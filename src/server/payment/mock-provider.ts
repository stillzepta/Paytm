import type { PaymentProvider } from './types';
import { createHmac,timingSafeEqual } from 'node:crypto';
export const mockPaymentProvider:PaymentProvider={
  async createMandate(input){return {reference:`MOCK-${input.policyId}-${crypto.randomUUID()}`,authorizationUrl:'/demo/mandate-authorization'};},
  async collect(input){const configured=process.env.MOCK_COLLECTION_OUTCOME;const status=configured==='failed'||configured==='pending'?configured:'succeeded';return {reference:`MOCK-COLLECTION-${input.idempotencyKey}`,status};},
  async cancel(){},
  async verifyWebhook(rawBody,signature){const secret=process.env.PAYMENT_WEBHOOK_SECRET;if(!secret)return false;const expected=Buffer.from(createHmac('sha256',secret).update(rawBody).digest('hex'));const actual=Buffer.from(signature.replace(/^sha256=/,''));return expected.length===actual.length&&timingSafeEqual(expected,actual);},
  parseWebhook(rawBody){return JSON.parse(rawBody);},
  async getCollectionStatus(){return 'pending';}
};
