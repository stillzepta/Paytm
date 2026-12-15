import { requireRole } from '@/server/auth';
import { db } from '@/server/db.mjs';
export function GET(req:Request){
  const auth=requireRole(req,['merchant']);if(auth.error)return auth.error;
  const merchant=db.prepare('SELECT id,name,type,city FROM merchants WHERE id=?').get(auth.session!.sub);
  const policies=db.prepare('SELECT * FROM policies WHERE merchant_id=? ORDER BY created_at DESC').all(auth.session!.sub) as {id:string;plan_id:string}[];
  const data=policies.map(policy=>({policy,mandate:db.prepare('SELECT * FROM mandates WHERE policy_id=?').get(policy.id),payments:db.prepare('SELECT * FROM premium_payments WHERE policy_id=? ORDER BY created_at DESC').all(policy.id),claims:db.prepare('SELECT * FROM claims WHERE policy_id=? ORDER BY created_at DESC').all(policy.id)}));
  const notifications=data.flatMap(x=>[...x.payments.map((p:any)=>({id:p.id,type:`premium_${p.status}`,message:`Premium collection ${p.status}`,createdAt:p.created_at})),...x.claims.map((c:any)=>({id:c.id,type:`claim_${c.status}`,message:`Claim status: ${c.status}`,createdAt:c.updated_at}))]).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  return Response.json({merchant,policies:data,notifications},{headers:{'Cache-Control':'no-store'}});
}
