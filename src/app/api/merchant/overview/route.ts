import { requireRole } from '@/server/auth';
import { db } from '@/server/db.mjs';
export async function GET(req:Request){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  const merchant=await db.prepare('SELECT id,name,type,city FROM merchants WHERE id=?').get(auth.session!.sub);
  const policies=await db.prepare('SELECT * FROM policies WHERE merchant_id=? ORDER BY created_at DESC').all(auth.session!.sub) as {id:string;plan_id:string}[];
  const data=await Promise.all(policies.map(async policy=>({policy,mandate:await db.prepare('SELECT * FROM mandates WHERE policy_id=?').get(policy.id),payments:await db.prepare('SELECT * FROM premium_payments WHERE policy_id=? ORDER BY created_at DESC').all(policy.id),claims:await db.prepare('SELECT * FROM claims WHERE policy_id=? ORDER BY created_at DESC').all(policy.id)})));
  const notifications=await db.prepare('SELECT id,type,title,body,status,created_at as createdAt FROM notification_outbox WHERE merchant_id=? ORDER BY created_at DESC LIMIT 100').all(auth.session!.sub);
  return Response.json({merchant,policies:data,notifications},{headers:{'Cache-Control':'no-store'}});
}
