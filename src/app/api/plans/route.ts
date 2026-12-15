import {plans} from '../../../server/protection.mjs';
export async function GET(){const provider=process.env.PAYMENT_PROVIDER||'mock';const paytm=provider==='paytm';return Response.json({source:'mock',paymentProvider:provider,supportedFrequencies:paytm?['weekly','monthly','yearly']:['daily','weekly','monthly','yearly'],plans})}
