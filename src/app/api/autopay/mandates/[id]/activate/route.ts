import { requireRole } from '@/server/auth';
import { db,timestamp,writeAudit } from '@/server/db.mjs';
import type { Frequency } from '@/server/payment/types';
function nextDate(frequency:Frequency){const d=new Date();if(frequency==='daily')d.setDate(d.getDate()+1);if(frequency==='weekly')d.setDate(d.getDate()+7);if(frequency==='monthly')d.setMonth(d.getMonth()+1);if(frequency==='yearly')d.setFullYear(d.getFullYear()+1);return d.toISOString();}
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
  const auth=requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const {id}=await params;const mandate=db.prepare('SELECT m.*,p.merchant_id FROM mandates m JOIN policies p ON p.id=m.policy_id WHERE m.id=? AND p.merchant_id=?').get(id,auth.session!.sub) as {id:string;policy_id:string;frequency:Frequency;status:string}|undefined;
    if(!mandate)return Response.json({error:'Mandate not found'},{status:404});if(mandate.status==='cancelled')return Response.json({error:'Mandate is cancelled'},{status:409});
    const due=nextDate(mandate.frequency);db.prepare("UPDATE mandates SET status='active',next_collection_at=? WHERE id=?").run(due,id);
    db.prepare("UPDATE policies SET status='awaiting_first_payment' WHERE id=?").run(mandate.policy_id);writeAudit(auth.session!.sub,'demo_mandate_activated','mandate',id);
    return Response.json({status:'active',nextCollectionAt:due,notice:'Simulated authorization only; no payment provider was contacted.'});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid confirmation'},{status:400});}
}
