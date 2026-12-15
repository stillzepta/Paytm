import { db,newId,timestamp } from '@/server/db.mjs';
import type { CollectionStatus,Frequency } from './types';
type Tx={query:(sql:string,...params:unknown[])=>Promise<{rows:any[];rowCount:number}>};
export function nextDueDate(from:Date,frequency:Frequency){
  const due=new Date(from);if(frequency==='daily')due.setDate(due.getDate()+1);if(frequency==='weekly')due.setDate(due.getDate()+7);
  if(frequency==='monthly'){const day=due.getDate();due.setDate(1);due.setMonth(due.getMonth()+1);const last=new Date(due.getFullYear(),due.getMonth()+1,0).getDate();due.setDate(Math.min(day,last));}
  if(frequency==='yearly')due.setFullYear(due.getFullYear()+1);return due.toISOString();
}
export async function finalizePayment(tx:Tx,input:{idempotencyKey:string;providerReference:string;status:CollectionStatus}){
  const found=await tx.query('SELECT a.*,m.policy_id,m.frequency,m.retry_count,m.status as mandate_status,p.status as policy_status,p.merchant_id FROM payment_attempts a JOIN mandates m ON m.id=a.mandate_id JOIN policies p ON p.id=m.policy_id WHERE a.idempotency_key=?',input.idempotencyKey);
  const attempt=found.rows[0];if(!attempt)throw new Error('Payment attempt not found');
  if(attempt.status==='succeeded'||attempt.status==='failed')return {duplicate:true,status:attempt.status};
  const now=timestamp();
  if(input.status==='pending'){
    await tx.query("UPDATE payment_attempts SET status='submitted',provider_reference=?,updated_at=? WHERE idempotency_key=?",input.providerReference,now,input.idempotencyKey);
    return {duplicate:false,status:'pending'};
  }
  await tx.query('UPDATE payment_attempts SET status=?,provider_reference=?,updated_at=? WHERE idempotency_key=?',input.status,input.providerReference,now,input.idempotencyKey);
  await tx.query('INSERT INTO premium_payments(id,policy_id,mandate_id,amount_paise,status,provider_reference,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(provider_reference) DO NOTHING',newId('premium'),attempt.policy_id,attempt.mandate_id,attempt.amount_paise,input.status,input.providerReference,now);
  if(Number(attempt.attempt_no)===0){
    const success=input.status==='succeeded';
    await tx.query("UPDATE policies SET payment_status=? WHERE id=? AND status!='cancelled'",success?'paid':'failed',attempt.policy_id);
    if(attempt.mandate_status==='active'&&success)await tx.query('UPDATE mandates SET next_collection_at=? WHERE id=?',nextDueDate(new Date(),attempt.frequency),attempt.mandate_id);
    const title=success?'First premium received':'First premium payment failed';
    const message=success?'Paytm confirmed the first premium. Insurance cover remains pending until the insurer confirms policy issuance.':'Paytm could not collect the first premium. The subscription may need to be set up again.';
    await tx.query("INSERT INTO notification_outbox(id,merchant_id,type,title,body,status,created_at) VALUES(?,?,?,?,?,'pending',?)",newId('notification'),attempt.merchant_id,`premium_${input.status}`,title,message,now);
    await tx.query('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)',newId('audit'),'payment_provider',`initial_premium_${input.status}`,'premium_payment',attempt.id,JSON.stringify({reference:input.providerReference,amountPaise:attempt.amount_paise}),now);
    return {duplicate:false,status:input.status,initialPayment:true};
  }
  if(attempt.mandate_status!=='active'||attempt.policy_status==='cancelled'){
    await tx.query("INSERT INTO notification_outbox(id,merchant_id,type,title,body,status,created_at) VALUES(?,?,'late_payment_result','Payment status update','A delayed provider result arrived after the mandate was paused or cancelled. Coverage status was not changed; contact support.','pending',?)",newId('notification'),attempt.merchant_id,now);
    await tx.query('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)',newId('audit'),'payment_provider','late_payment_result','premium_payment',attempt.id,JSON.stringify({reference:input.providerReference,status:input.status}),now);
    return {duplicate:false,status:input.status,outOfSequence:true};
  }
  const success=input.status==='succeeded';const newRetryCount=success?0:Number(attempt.retry_count)+1;const retryExhausted=!success&&newRetryCount>=3;
  const next=success?nextDueDate(new Date(),attempt.frequency):retryExhausted?null:new Date(Date.now()+24*60*60*1000).toISOString();
  await tx.query('UPDATE mandates SET retry_count=?,status=?,next_collection_at=? WHERE id=?',newRetryCount,retryExhausted?'paused':'active',next,attempt.mandate_id);
  await tx.query('UPDATE policies SET status=?,payment_status=? WHERE id=?',success?'active':'payment_failed',success?'paid':'failed',attempt.policy_id);
  const title=success?'Premium collected':'Premium collection failed';
  const message=success?'Your premium payment was received.':retryExhausted?'We could not collect your premium after three attempts. Please contact support.':'We could not collect your premium. We will retry tomorrow.';
  await tx.query("INSERT INTO notification_outbox(id,merchant_id,type,title,body,status,created_at) VALUES(?,?,?,?,?,'pending',?)",newId('notification'),attempt.merchant_id,`premium_${input.status}`,title,message,now);
  await tx.query('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)',newId('audit'),'payment_provider',`premium_${input.status}`,'premium_payment',attempt.id,JSON.stringify({reference:input.providerReference,amountPaise:attempt.amount_paise}),now);
  return {duplicate:false,status:input.status,retryExhausted,nextCollectionAt:next};
}
