import {plans} from '../../../server/protection.mjs';
export async function GET(){const paytm=process.env.PAYMENT_PROVIDER==='paytm';return Response.json({source:'mock',paymentProvider:paytm?'paytm':'mock',supportedFrequencies:paytm?['weekly','monthly','yearly']:['daily','weekly','monthly','yearly'],plans})}
