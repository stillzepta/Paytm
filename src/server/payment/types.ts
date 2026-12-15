export type Frequency = 'daily'|'weekly'|'monthly'|'yearly';
export type CollectionStatus='succeeded'|'failed'|'pending';
export type PaymentEvent={eventId:string;type:'mandate.pending'|'mandate.activated'|'mandate.paused'|'mandate.cancelled'|'collection.succeeded'|'collection.failed';mandateReference:string;paymentReference?:string;idempotencyKey?:string;amountPaise?:number};
export type PaymentAuthorization={action:string;fields:Record<string,string>};
export interface PaymentProvider {
  createMandate(input:{merchantId:string;policyId:string;amountPaise:number;frequency:Frequency}):Promise<{reference:string;authorizationUrl?:string;authorization?:PaymentAuthorization;initialPaymentOrderId?:string}>;
  collect(input:{mandateReference:string;amountPaise:number;idempotencyKey:string}):Promise<{reference:string;status:CollectionStatus}>;
  cancel(mandateReference:string):Promise<void>;
  verifyWebhook(rawBody:string,signature:string):Promise<boolean>;
  parseWebhook(rawBody:string):PaymentEvent;
  getCollectionStatus(providerReference:string):Promise<CollectionStatus>;
}
