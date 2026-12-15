import type { PaymentProvider } from './types';
export const mockPaymentProvider:PaymentProvider={
  async createMandate(input){return {reference:`MOCK-${input.policyId}-${crypto.randomUUID()}`,authorizationUrl:'/demo/mandate-authorization'};},
  async collect(input){return {reference:`MOCK-COLLECTION-${input.idempotencyKey}`,succeeded:true};},
  async cancel(){},
  async verifyWebhook(){return false;}
};
