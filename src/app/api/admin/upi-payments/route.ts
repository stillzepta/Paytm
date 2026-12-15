import { requireRole } from '@/server/auth';
import { db } from '@/server/db.mjs';

export async function GET(req:Request){
  const auth=await requireRole(req,['admin']);if(auth.error)return auth.error;
  if(process.env.PAYMENT_PROVIDER!=='upi-manual')return Response.json({payments:[]},{headers:{'Cache-Control':'no-store'}});
  const payments=await db.prepare("SELECT u.id,u.policy_id as policyId,u.merchant_id as merchantId,m.name as merchantName,u.amount_paise as amountPaise,u.payment_reference as paymentReference,u.status,u.created_at as createdAt FROM manual_upi_payments u JOIN merchants m ON m.id=u.merchant_id WHERE u.status='pending' ORDER BY u.created_at").all();
  return Response.json({payments},{headers:{'Cache-Control':'no-store'}});
}
