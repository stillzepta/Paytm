import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db,newId,notifyMerchant,timestamp,writeAudit } from '@/server/db.mjs';
import { paymentProvider } from '@/server/payment';
const bodySchema=z.object({success:z.boolean().default(true)});
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const {success}=bodySchema.parse(await req.json());const {id}=await params;
    const mandate=await db.prepare('SELECT m.*,p.merchant_id FROM mandates m JOIN policies p ON p.id=m.policy_id WHERE m.id=? AND p.merchant_id=?').get(id,auth.session!.sub) as {id:string;policy_id:string;provider_reference:string;amount_paise:number;status:string;frequency:'daily'|'weekly'|'monthly'|'yearly'}|undefined;
    if(!mandate)return Response.json({error:'Mandate not found'},{status:404});if(mandate.status!=='active')return Response.json({error:'Mandate is not active'},{status:409});
    if(process.env.NODE_ENV==='production')return Response.json({error:'Manual collection is demo-only; production collections run through the scheduler and provider.'},{status:409});
    const paymentId=newId('premium');const result=success?await paymentProvider().collect({mandateReference:mandate.provider_reference,amountPaise:mandate.amount_paise,idempotencyKey:paymentId}):{reference:`MOCK-FAILED-${paymentId}`,status:'failed' as const};
    const status=result.status==='succeeded'?'succeeded':'failed';const created=timestamp();
    await db.prepare('INSERT INTO premium_payments(id,policy_id,mandate_id,amount_paise,status,provider_reference,created_at) VALUES(?,?,?,?,?,?,?)').run(paymentId,mandate.policy_id,id,mandate.amount_paise,status,result.reference,created);
    const policyStatus=result.status==='succeeded'?'active':'payment_failed';await db.prepare('UPDATE policies SET status=? WHERE id=?').run(policyStatus,mandate.policy_id);
    const retryAt=result.status==='succeeded'?nextDue(mandate.frequency):new Date(Date.now()+24*60*60*1000).toISOString();await db.prepare('UPDATE mandates SET next_collection_at=? WHERE id=?').run(retryAt,id);
    await writeAudit(auth.session!.sub,`premium_${status}`,'premium_payment',paymentId,{policyId:mandate.policy_id,amountPaise:mandate.amount_paise});
    await notifyMerchant(auth.session!.sub,`premium_${status}`,'Premium update',status==='succeeded'?'Your demo premium collection succeeded.':'Your demo premium collection failed; a retry is scheduled.');
    return Response.json({payment:{id:paymentId,status,amountPaise:mandate.amount_paise,createdAt:created},policyStatus,nextCollectionAt:retryAt,retryAt:result.status==='succeeded'?null:retryAt,notice:'Simulated collection only; no funds moved.'},{status:201});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid collection request'},{status:400});}
}
function nextDue(frequency:'daily'|'weekly'|'monthly'|'yearly'){const d=new Date();if(frequency==='daily')d.setDate(d.getDate()+1);if(frequency==='weekly')d.setDate(d.getDate()+7);if(frequency==='monthly')d.setMonth(d.getMonth()+1);if(frequency==='yearly')d.setFullYear(d.getFullYear()+1);return d.toISOString();}
