import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db,newId,timestamp,writeAudit } from '@/server/db.mjs';
import { mockPaymentProvider } from '@/server/payment/mock-provider';
const schema=z.object({policyId:z.string(),consent:z.literal(true)});
export async function POST(req:Request){
  const auth=requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const input=schema.parse(await req.json());const policy=db.prepare('SELECT * FROM policies WHERE id=? AND merchant_id=?').get(input.policyId,auth.session!.sub) as {id:string;merchant_id:string;frequency:'daily'|'weekly'|'monthly'|'yearly';premium_paise:number;status:string}|undefined;
    if(!policy)return Response.json({error:'Policy not found'},{status:404});
    if(policy.status==='cancelled')return Response.json({error:'Policy is cancelled'},{status:409});
    const existing=db.prepare("SELECT * FROM mandates WHERE policy_id=? AND status!='cancelled'").get(policy.id);
    if(existing)return Response.json({mandate:existing});
    const provider=await mockPaymentProvider.createMandate({merchantId:policy.merchant_id,policyId:policy.id,amountPaise:policy.premium_paise,frequency:policy.frequency});
    const mandate={id:newId('mandate'),policyId:policy.id,frequency:policy.frequency,amountPaise:policy.premium_paise,status:'authorization_pending',providerReference:provider.reference,createdAt:timestamp()};
    db.prepare('INSERT INTO mandates(id,policy_id,frequency,amount_paise,status,provider_reference,created_at) VALUES(?,?,?,?,?,?,?)').run(mandate.id,mandate.policyId,mandate.frequency,mandate.amountPaise,mandate.status,mandate.providerReference,mandate.createdAt);
    db.prepare('UPDATE policies SET mandate_id=? WHERE id=?').run(mandate.id,policy.id);
    writeAudit(auth.session!.sub,'recurring_consent_recorded','mandate',mandate.id,{amountPaise:mandate.amountPaise,frequency:mandate.frequency});
    return Response.json({mandate,authorizationUrl:`${provider.authorizationUrl}?mandate=${mandate.id}`,notice:'Mock provider only. No real mandate or payment is created.'},{status:201});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid request'},{status:400});}
}
