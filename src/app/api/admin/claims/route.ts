import { requireRole } from '@/server/auth';
import { db } from '@/server/db.mjs';
export function GET(req:Request){
  const auth=requireRole(req,['admin']);if(auth.error)return auth.error;
  const claims=db.prepare(`SELECT c.*,m.name as merchant_name,m.type as merchant_type,p.plan_id FROM claims c JOIN merchants m ON m.id=c.merchant_id JOIN policies p ON p.id=c.policy_id ORDER BY c.created_at DESC`).all() as {id:string}[];
  return Response.json({claims:claims.map(c=>({...c,evidence:db.prepare('SELECT id,file_name as fileName,mime_type as mimeType FROM claim_evidence WHERE claim_id=?').all(c.id)}))},{headers:{'Cache-Control':'no-store'}});
}
