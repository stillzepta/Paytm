import type { PaymentProvider } from './types';
import { mockPaymentProvider } from './mock-provider';
import { paytmPaymentProvider } from './paytm-provider';
const unavailable:PaymentProvider={
  async createMandate(){throw new Error('Configure an approved payment provider adapter');},
  async collect(){throw new Error('Configure an approved payment provider adapter');},
  async cancel(){throw new Error('Configure an approved payment provider adapter');},
  async verifyWebhook(){return false;},
  parseWebhook(){throw new Error('Configure a provider-specific webhook parser');},
  async getCollectionStatus(){throw new Error('Configure an approved payment provider adapter');}
};
export function paymentProvider(){
  if(process.env.PAYMENT_PROVIDER==='mock'&&process.env.NODE_ENV!=='production')return mockPaymentProvider;
  if(process.env.PAYMENT_PROVIDER==='paytm')return paytmPaymentProvider;
  return unavailable;
}
