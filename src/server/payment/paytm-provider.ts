import 'server-only';
import PaytmChecksum from 'paytmchecksum';
import { createHash } from 'node:crypto';
import type { CollectionStatus, Frequency, PaymentEvent, PaymentProvider } from './types';

type PaytmEnvelope<T> = { head?: { signature?: string }; body?: T };
type PaytmBody = Record<string, unknown>;

function config() {
  const mid = process.env.PAYTM_MID;
  const key = process.env.PAYTM_MERCHANT_KEY;
  if (!mid || !key) throw new Error('Set PAYTM_MID and PAYTM_MERCHANT_KEY before using the Paytm gateway.');
  const environment = process.env.PAYTM_ENVIRONMENT;
  if (environment !== 'staging' && environment !== 'production') throw new Error('Set PAYTM_ENVIRONMENT to staging or production.');
  if (process.env.NODE_ENV === 'production' && environment !== 'production') throw new Error('Production deployments must explicitly set PAYTM_ENVIRONMENT=production.');
  const production = environment === 'production';
  const paymentMode = process.env.PAYTM_SUBSCRIPTION_MODE || 'UPI';
  if (!['UPI', 'CC', 'DC', 'BANK_MANDATE'].includes(paymentMode)) throw new Error('PAYTM_SUBSCRIPTION_MODE must be UPI, CC, DC, or BANK_MANDATE.');
  return {
    mid,
    key,
    website: process.env.PAYTM_WEBSITE || (production ? 'DEFAULT' : 'WEBSTAGING'),
    baseUrl: production ? 'https://secure.paytmpayments.com' : 'https://securestage.paytmpayments.com',
    paymentMode,
  };
}

function amount(paise: number) {
  if (!Number.isSafeInteger(paise) || paise < 0) throw new Error('Payment amount must be a non-negative integer in paise.');
  return (paise / 100).toFixed(2);
}

function orderId(prefix: string, seed: string) {
  return `${prefix}_${createHash('sha256').update(seed).digest('hex').slice(0, 32)}`;
}

function frequency(f: Frequency) {
  if (f === 'daily') throw new Error('Paytm UPI AutoPay does not support daily billing. Choose weekly, monthly, or yearly.');
  return f === 'weekly' ? 'WEEK' : f === 'monthly' ? 'MONTH' : 'YEAR';
}

async function signedRequest<T>(url: string, body: PaytmBody, additionalHead: Record<string, string> = {}): Promise<T> {
  const { key } = config();
  const signature = await PaytmChecksum.generateSignature(JSON.stringify(body), key);
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body, head: { ...additionalHead, signature } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Paytm returned HTTP ${response.status}.`);
  const envelope = await response.json() as PaytmEnvelope<T>;
  if (!envelope.body || !envelope.head?.signature) throw new Error('Paytm response was missing its signed body.');
  const valid = await PaytmChecksum.verifySignature(JSON.stringify(envelope.body), key, envelope.head.signature);
  if (!valid) throw new Error('Paytm response signature validation failed.');
  return envelope.body;
}

function dateInIndia(date: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function parseFields(raw: string) {
  const fields = new URLSearchParams(raw);
  return Object.fromEntries(fields.entries());
}

export const paytmPaymentProvider: PaymentProvider = {
  async createMandate(input) {
    const cfg = config();
    const order = orderId('DSM', input.policyId);
    const today = new Date();
    const expiry = new Date(today);
    expiry.setFullYear(expiry.getFullYear() + 5);
    const callbackUrl = process.env.PAYTM_CALLBACK_URL;
    if (!callbackUrl || !callbackUrl.startsWith('https://')) throw new Error('Set PAYTM_CALLBACK_URL to the public HTTPS payment callback URL.');

    // UPI AutoPay accepts weekly, monthly and yearly intervals. Daily cover needs
    // a separate, explicitly approved manual debit workflow.
    const subscriptionBody = {
      requestType: 'NATIVE_SUBSCRIPTION',
      mid: cfg.mid,
      websiteName: cfg.website,
      orderId: order,
      txnAmount: { value: amount(input.amountPaise), currency: 'INR' },
      userInfo: { custId: input.merchantId.replace(/[^a-zA-Z0-9@!=$_\.]/g, '_').slice(0, 50) },
      subscriptionAmountType: 'FIX',
      renewalAmount: amount(input.amountPaise),
      autoRenewal: true,
      autoRetry: true,
      subscriptionPaymentMode: cfg.paymentMode,
      subscriptionFrequency: '1',
      subscriptionFrequencyUnit: frequency(input.frequency),
      subscriptionStartDate: dateInIndia(today),
      subscriptionGraceDays: input.frequency === 'weekly' ? '1' : '3',
      subscriptionExpiryDate: dateInIndia(expiry),
      subscriptionEnableRetry: '1',
      subscriptionRetryCount: '3',
      callbackUrl,
    };
    const createPath = process.env.PAYTM_ENVIRONMENT === 'production' ? '/theia/api/v1/subscription/create' : '/subscription/create';
    const endpoint = `${cfg.baseUrl}${createPath}?mid=${encodeURIComponent(cfg.mid)}&orderId=${encodeURIComponent(order)}`;
    const result = await signedRequest<{ resultInfo?: { resultStatus?: string; resultMsg?: string }; subscriptionId?: string; txnToken?: string }>(endpoint, subscriptionBody);
    if (result.resultInfo?.resultStatus !== 'S' || !result.subscriptionId || !result.txnToken) {
      throw new Error(result.resultInfo?.resultMsg || 'Paytm could not initialize the subscription.');
    }
    const authorizationUrl = `${cfg.baseUrl}/order/pay?mid=${encodeURIComponent(cfg.mid)}&orderId=${encodeURIComponent(order)}`;
    return {
      reference: result.subscriptionId,
      authorizationUrl,
      authorization: { action: authorizationUrl, fields: { txnToken: result.txnToken, SUBSCRIPTION_ID: result.subscriptionId, paymentMode: cfg.paymentMode } },
      initialPaymentOrderId: order,
    };
  },

  async collect(input) {
    void input;
    throw new Error('Paytm is configured for automatic subscription collection; never dispatch a second manual debit.');
  },

  async cancel(subscriptionId) {
    const cfg = config();
    const body = { mid: cfg.mid, subsId: subscriptionId };
    const result = await signedRequest<{ code?: string | number; status?: string; message?: string; resultInfo?: { code?: string | number; status?: string; message?: string } }>(`${cfg.baseUrl}/subscription/cancel`, body, { tokenType: 'AES' });
    const status = result.resultInfo?.status || result.status;
    const code = result.resultInfo?.code ?? result.code;
    if (String(code) !== '200' && status !== 'SUCCESS') throw new Error(result.resultInfo?.message || result.message || 'Paytm could not cancel the subscription.');
  },

  async verifyWebhook(rawBody) {
    const checksum = parseFields(rawBody).CHECKSUMHASH;
    const key = process.env.PAYTM_MERCHANT_KEY;
    if (!checksum || !key) return false;
    const fields = parseFields(rawBody);
    delete fields.CHECKSUMHASH;
    return PaytmChecksum.verifySignature(fields as unknown as Parameters<typeof PaytmChecksum.verifySignature>[0], key, checksum);
  },

  parseWebhook(rawBody): PaymentEvent {
    const fields = parseFields(rawBody);
    const status = fields.STATUS || fields.status || '';
    const mandateReference = fields.SUBS_ID || fields.subsId || fields.subscriptionId || '';
    const order = fields.ORDERID || fields.orderId || '';
    const paymentReference = fields.TXNID || fields.txnId || order;
    const amountPaise = Math.round(Number(fields.TXNAMOUNT || fields.txnAmount || 0) * 100);
    if (!mandateReference || !order) throw new Error('Paytm callback is missing subscription or order reference.');
    if (status === 'ACTIVE' || status === 'RESUMED') {
      return { eventId: `${order}:${status}:${mandateReference}`, type: 'mandate.activated', mandateReference };
    }
    if (status === 'AUTHORIZED' || status === 'AUTHORISED' || status === 'INIT' || status === 'IN_AUTHORIZATION' || status === 'NPCI_PENDING' || status === 'PPBL_PENDING') {
      return { eventId: `${order}:${status}:${mandateReference}`, type: 'mandate.pending', mandateReference };
    }
    if (status === 'SUSPENDED' || status === 'USER_SUSPENDED' || status === 'MERCHANT_SUSPENDED' || status === 'PPBL_SUSPENDED') {
      return { eventId: `${order}:${status}:${mandateReference}`, type: 'mandate.paused', mandateReference };
    }
    if (status === 'REJECT' || status === 'CLOSED' || status === 'EXPIRED' || status === 'CANCELLED' || status === 'USER_CANCELLED' || status === 'MERCHANT_CANCELLED' || status === 'AUTHORIZATION_FAILED') {
      return { eventId: `${order}:${status}:${mandateReference}`, type: 'mandate.cancelled', mandateReference };
    }
    const success = status === 'TXN_SUCCESS';
    const failed = status === 'TXN_FAILURE';
    if (!success && !failed) throw new Error('Paytm callback status is not final.');
    return {
      eventId: `${order}:${status}:${paymentReference}`,
      type: success ? 'collection.succeeded' : 'collection.failed',
      mandateReference,
      paymentReference,
      idempotencyKey: order,
      amountPaise,
    };
  },

  async getCollectionStatus(orderIdValue): Promise<CollectionStatus> {
    const cfg = config();
    const body = { mid: cfg.mid, orderId: orderIdValue };
    const result = await signedRequest<{ resultInfo?: { resultStatus?: string } }>(`${cfg.baseUrl}/v3/order/status`, body);
    const status = result.resultInfo?.resultStatus;
    if (status === 'TXN_SUCCESS') return 'succeeded';
    if (status === 'TXN_FAILURE') return 'failed';
    return 'pending';
  },
};
