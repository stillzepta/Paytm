import { requireRole } from '@/server/auth';
import { db } from '@/server/db.mjs';
export async function GET(req:Request){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  const notifications=await db.prepare('SELECT id,type,title,body,status,created_at as createdAt,sent_at as sentAt FROM notification_outbox WHERE merchant_id=? ORDER BY created_at DESC LIMIT 100').all(auth.session!.sub);
  return Response.json({notifications},{headers:{'Cache-Control':'no-store'}});
}
