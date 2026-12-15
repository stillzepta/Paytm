import { requireRole } from '@/server/auth';
import { db,notifyMerchant,writeAudit } from '@/server/db.mjs';
import { paymentProvider } from '@/server/payment';
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  const {id}=await params;const mandate=await db.prepare('SELECT m.*,p.merchant_id FROM mandates m JOIN policies p ON p.id=m.policy_id WHERE m.id=? AND p.merchant_id=?').get(id,auth.session!.sub) as {id:string;policy_id:string;provider_reference:string;status:string}|undefined;
  if(!mandate)return Response.json({error:'Mandate not found'},{status:404});
  await paymentProvider().cancel(mandate.provider_reference);
  await db.prepare("UPDATE mandates SET status='cancelled',next_collection_at=NULL WHERE id=?").run(id);
  await db.prepare("UPDATE policies SET status='cancelled' WHERE id=?").run(mandate.policy_id);
  await writeAudit(auth.session!.sub,'mandate_cancelled','mandate',id);await notifyMerchant(auth.session!.sub,'mandate_cancelled','AutoPay cancelled','Your demo mandate was cancelled.');
  return Response.json({status:'cancelled',notice:'Demo cancellation recorded. Review insurer terms for actual coverage and refund effects.'});
}
