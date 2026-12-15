import { validCronRequest } from '@/server/cron-auth';
import { db,newId,timestamp } from '@/server/db.mjs';
import { paymentProvider } from '@/server/payment';
import { finalizePayment } from '@/server/payment/operations';
export const runtime='nodejs';
export async function POST(req:Request){
  if(!process.env.CRON_SECRET)return Response.json({error:'CRON_SECRET is not configured'},{status:503});
  if(!validCronRequest(req))return Response.json({error:'Unauthorized scheduler request'},{status:401});
  if(process.env.PAYMENT_PROVIDER==='paytm')return Response.json({checked:0,results:[],mode:'Paytm manages subscription collection and retries; wait for its signed callback.'});
  const now=timestamp();const due=await db.prepare("SELECT m.*,p.merchant_id FROM mandates m JOIN policies p ON p.id=m.policy_id WHERE m.status='active' AND m.next_collection_at<=? ORDER BY m.next_collection_at LIMIT 100").all(now) as {id:string;policy_id:string;merchant_id:string;frequency:string;amount_paise:number;retry_count:number;next_collection_at:string;provider_reference:string}[];
  const provider=paymentProvider();const results=[];
  for(const mandate of due){
    const key=`autopay:${mandate.id}:${mandate.next_collection_at}`;const attemptId=newId('attempt');const attemptNo=mandate.retry_count+1;
    const inserted=await db.query('INSERT INTO payment_attempts(id,mandate_id,idempotency_key,due_at,attempt_no,amount_paise,status,created_at,updated_at) VALUES(?,?,?,?,?,? ,\'queued\',?,?) ON CONFLICT(idempotency_key) DO NOTHING RETURNING id',[attemptId,mandate.id,key,mandate.next_collection_at,attemptNo,mandate.amount_paise,now,now]);
    const attempt=inserted.rows[0]||await db.prepare('SELECT id,status FROM payment_attempts WHERE idempotency_key=?').get(key) as {id:string;status:string}|undefined;
    if(!attempt||attempt.status==='submitted'||attempt.status==='succeeded'||attempt.status==='failed'){results.push({mandateId:mandate.id,status:'already_dispatched'});continue;}
    try{
      const payment=await provider.collect({mandateReference:mandate.provider_reference,amountPaise:mandate.amount_paise,idempotencyKey:key});
      await db.prepare("UPDATE payment_attempts SET status='submitted',provider_reference=?,updated_at=? WHERE id=? AND status='queued'").run(payment.reference,timestamp(),attempt.id);
      if(payment.status!=='pending')await db.transaction(tx=>finalizePayment(tx,{idempotencyKey:key,providerReference:payment.reference,status:payment.status}));
      results.push({mandateId:mandate.id,status:payment.status});
    }catch(error){if(process.env.NODE_ENV!=='production')console.error('Collection dispatch failed',error);results.push({mandateId:mandate.id,status:'queued_for_safe_retry'});}
  }
  return Response.json({checked:due.length,results});
}
