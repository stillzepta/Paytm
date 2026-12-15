import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db,timestamp,writeAudit } from '@/server/db.mjs';
const schema=z.object({action:z.enum(['start_review','request_information','approve','reject','start_payout','mark_paid']),note:z.string().max(1000).optional(),payoutReference:z.string().max(120).optional()});
const rules={start_review:{next:'in_review',from:['submitted','needs_information']},request_information:{next:'needs_information',from:['in_review','submitted']},approve:{next:'approved',from:['in_review']},reject:{next:'rejected',from:['in_review']},start_payout:{next:'payout_processing',from:['approved']},mark_paid:{next:'paid',from:['payout_processing']}} as const;
export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){
  const auth=requireRole(req,['admin']);if(auth.error)return auth.error;
  try{
    const body=schema.parse(await req.json());const {id}=await params;const claim=db.prepare('SELECT status FROM claims WHERE id=?').get(id) as {status:string}|undefined;
    if(!claim)return Response.json({error:'Claim not found'},{status:404});const rule=rules[body.action];if(!(rule.from as readonly string[]).includes(claim.status))return Response.json({error:`Cannot ${body.action} from ${claim.status}`},{status:409});
    db.prepare('UPDATE claims SET status=?,admin_note=COALESCE(?,admin_note),payout_reference=COALESCE(?,payout_reference),updated_at=? WHERE id=?').run(rule.next,body.note||null,body.payoutReference||null,timestamp(),id);
    writeAudit(auth.session!.sub,body.action,'claim',id,{status:rule.next,note:body.note});return Response.json({id,status:rule.next,note:body.note,payoutReference:body.payoutReference});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid review update'},{status:400});}
}
