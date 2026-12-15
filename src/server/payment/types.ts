export type Frequency = 'daily'|'weekly'|'monthly'|'yearly';
export interface PaymentProvider {
  createMandate(input:{merchantId:string;policyId:string;amountPaise:number;frequency:Frequency}):Promise<{reference:string;authorizationUrl?:string}>;
  collect(input:{mandateReference:string;amountPaise:number;idempotencyKey:string}):Promise<{reference:string;succeeded:boolean}>;
  cancel(mandateReference:string):Promise<void>;
  verifyWebhook(rawBody:string,signature:string):Promise<boolean>;
}
