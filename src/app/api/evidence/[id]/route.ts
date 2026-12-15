import { requireRole } from '@/server/auth';
import { db } from '@/server/db.mjs';
import { getEvidence } from '@/server/storage';
export const runtime='nodejs';
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
  const auth=await requireRole(req,['merchant','admin']);if(auth.error)return auth.error;
  const {id}=await params;const item=await db.prepare('SELECT * FROM claim_evidence WHERE id=?').get(id) as {merchant_id:string;file_name:string;mime_type:string;storage_ref:string;file_path:string}|undefined;
  if(!item||(auth.session!.role==='merchant'&&item.merchant_id!==auth.session!.sub))return Response.json({error:'Evidence not found'},{status:404});
  const bytes=await getEvidence(item.storage_ref||`file:${item.file_path}`);
  return new Response(bytes,{headers:{'Content-Type':item.mime_type,'Content-Disposition':'attachment','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
