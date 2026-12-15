import { requireRole } from '@/server/auth';
import { db } from '@/server/db.mjs';
export async function GET(req:Request){
  const auth=await requireRole(req,['admin']);if(auth.error)return auth.error;
  const claims=await db.prepare(`SELECT c.*,m.name as merchant_name,m.type as merchant_type,p.plan_id FROM claims c JOIN merchants m ON m.id=c.merchant_id JOIN policies p ON p.id=c.policy_id ORDER BY c.created_at DESC`).all() as {id:string}[];
  const output=await Promise.all(claims.map(async c=>({...c,evidence:await db.prepare('SELECT id,file_name as fileName,mime_type as mimeType FROM claim_evidence WHERE claim_id=?').all(c.id)})));
  return Response.json({claims:output},{headers:{'Cache-Control':'no-store'}});
}
