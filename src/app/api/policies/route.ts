import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db, newId, timestamp, writeAudit } from '@/server/db.mjs';
import { plans } from '../../../server/protection.mjs';
const schema=z.object({planId:z.string(),frequency:z.enum(['daily','weekly','monthly','yearly'])});
function priceFor(annualPaise:number,frequency:'daily'|'weekly'|'monthly'|'yearly'){
  if(frequency==='daily')return Math.ceil(annualPaise/365);
  if(frequency==='weekly')return Math.ceil(annualPaise*7/365);
  if(frequency==='monthly')return Math.ceil(annualPaise/12);
  return annualPaise;
}
export async function GET(req:Request){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  const policies=await db.prepare('SELECT * FROM policies WHERE merchant_id=? ORDER BY created_at DESC').all(auth.session!.sub);
  return Response.json({policies});
}
export async function POST(req:Request){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const input=schema.parse(await req.json());const plan=plans.find(p=>p.id===input.planId);
    if(!plan)return Response.json({error:'Select a valid sample plan'},{status:404});
    const policy={id:newId('policy'),merchantId:auth.session!.sub,planId:plan.id,frequency:input.frequency,premiumPaise:priceFor(plan.annualPaise,input.frequency),status:'awaiting_mandate',createdAt:timestamp()};
    await db.prepare('INSERT INTO policies(id,merchant_id,plan_id,frequency,premium_paise,status,created_at) VALUES(?,?,?,?,?,?,?)').run(policy.id,policy.merchantId,policy.planId,policy.frequency,policy.premiumPaise,policy.status,policy.createdAt);
    await writeAudit(auth.session!.sub,'plan_selected','policy',policy.id,{planId:plan.id,frequency:policy.frequency,premiumPaise:policy.premiumPaise});
    return Response.json({policy,consentRequired:true,message:'Review the sample terms and authorize a recurring mandate before any simulated collection.'},{status:201});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid request'},{status:400});}
}
