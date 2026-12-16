import { requireRole } from '@/server/auth';
import { db,notifyMerchant,timestamp,writeAudit } from '@/server/db.mjs';
import type { Frequency } from '@/server/payment/types';
import { nextDueDate } from '@/server/payment/operations';
const nextDate=(frequency:Frequency)=>nextDueDate(new Date(),frequency);
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
  if(process.env.NODE_ENV==='production')return Response.json({error:'Production mandate activation comes from the verified provider webhook.'},{status:409});
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const {id}=await params;const mandate=await db.prepare('SELECT m.*,p.merchant_id FROM mandates m JOIN policies p ON p.id=m.policy_id WHERE m.id=? AND p.merchant_id=?').get(id,auth.session!.sub) as {id:string;policy_id:string;frequency:Frequency;status:string;next_collection_at:string|null}|undefined;
    if(!mandate)return Response.json({error:'Mandate not found'},{status:404});if(mandate.status==='cancelled')return Response.json({error:'Mandate is cancelled'},{status:409});
    if(mandate.status==='active')return Response.json({status:'active',nextCollectionAt:mandate.next_collection_at,notice:'Mandate was already active; nothing changed.'});
    const due=nextDate(mandate.frequency);await db.prepare("UPDATE mandates SET status='active',next_collection_at=? WHERE id=?").run(due,id);
    await db.prepare("UPDATE policies SET status='awaiting_first_payment' WHERE id=? AND status NOT IN ('active','cancelled')").run(mandate.policy_id);await writeAudit(auth.session!.sub,'demo_mandate_activated','mandate',id);await notifyMerchant(auth.session!.sub,'mandate_active','AutoPay enabled','The demo mandate is active.');
    return Response.json({status:'active',nextCollectionAt:due,notice:'Simulated authorization only; no payment provider was contacted.'});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid confirmation'},{status:400});}
}
