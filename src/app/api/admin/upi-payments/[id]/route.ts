import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db,newId,timestamp } from '@/server/db.mjs';

const schema=z.object({action:z.enum(['confirm','reject']),upiReference:z.string().trim().min(6).max(100).optional(),note:z.string().max(500).optional()}).refine(v=>v.action!=='confirm'||Boolean(v.upiReference),{message:'Enter the transfer reference after checking the receiving account.'});
export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){
  const auth=await requireRole(req,['admin']);if(auth.error)return auth.error;
  if(process.env.NODE_ENV==='production'||process.env.PAYMENT_PROVIDER!=='upi-manual')return Response.json({error:'Manual UPI is a local prototype mode.'},{status:409});
  try{
    const input=schema.parse(await req.json());const {id}=await params;const now=timestamp();
    const result=await db.transaction(async tx=>{
      const found=await tx.query("SELECT * FROM manual_upi_payments WHERE id=? AND status='pending'",id);const payment=found.rows[0];
      if(!payment)throw new Error('Pending UPI payment not found.');
      if(input.action==='confirm'){
        const updated=await tx.query("UPDATE manual_upi_payments SET status='confirmed',upi_reference=?,verified_by=?,verified_at=?,updated_at=? WHERE id=? AND status='pending' RETURNING id",input.upiReference,auth.session!.sub,now,now,id);
        if(!updated.rows.length)throw new Error('Payment was already reviewed.');
        await tx.query("UPDATE policies SET payment_status='paid' WHERE id=? AND status!='cancelled'",payment.policy_id);
        await tx.query("INSERT INTO notification_outbox(id,merchant_id,type,title,body,status,created_at) VALUES(?,?,'premium_paid','UPI payment verified','Your UPI transfer was verified. Insurance cover still requires insurer policy issuance.','pending',?)",newId('notification'),payment.merchant_id,now);
      }else{
        const updated=await tx.query("UPDATE manual_upi_payments SET status='rejected',review_note=?,verified_by=?,verified_at=?,updated_at=? WHERE id=? AND status='pending' RETURNING id",input.note||null,auth.session!.sub,now,now,id);
        if(!updated.rows.length)throw new Error('Payment was already reviewed.');
        await tx.query("UPDATE policies SET payment_status='failed' WHERE id=? AND status!='cancelled'",payment.policy_id);
        await tx.query("INSERT INTO notification_outbox(id,merchant_id,type,title,body,status,created_at) VALUES(?,?,'premium_rejected','UPI payment not verified','We could not verify the transfer in the receiving account. Contact support if you believe this is an error.','pending',?)",newId('notification'),payment.merchant_id,now);
      }
      await tx.query('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)',newId('audit'),auth.session!.sub,`manual_upi_${input.action}`,'manual_upi_payment',id,JSON.stringify({upiReference:input.upiReference,note:input.note}),now);
      return {id,status:input.action==='confirm'?'confirmed':'rejected'};
    });
    return Response.json(result);
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Could not review UPI payment'},{status:400});}
}
