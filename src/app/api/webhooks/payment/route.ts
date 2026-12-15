import { paymentProvider } from '@/server/payment';
import { db,newId,timestamp } from '@/server/db.mjs';
import { nextDueDate,finalizePayment } from '@/server/payment/operations';
import type { PaymentEvent } from '@/server/payment/types';
import { z } from 'zod';
export const runtime='nodejs';
const MAX_WEBHOOK_BYTES=64*1024;
const eventSchema=z.object({eventId:z.string().min(1).max(200),type:z.enum(['mandate.activated','mandate.cancelled','collection.succeeded','collection.failed']),mandateReference:z.string().min(1),paymentReference:z.string().optional(),idempotencyKey:z.string().optional(),amountPaise:z.number().int().nonnegative().optional()});
export async function POST(req:Request){
  if(Number(req.headers.get('content-length')||0)>MAX_WEBHOOK_BYTES)return Response.json({error:'Webhook payload too large'},{status:413});
  const raw=await req.text();if(Buffer.byteLength(raw)>MAX_WEBHOOK_BYTES)return Response.json({error:'Webhook payload too large'},{status:413});
  const signature=req.headers.get('x-provider-signature')||'';const provider=paymentProvider();
  if(!await provider.verifyWebhook(raw,signature))return Response.json({error:'Invalid webhook signature'},{status:401});
  let event:PaymentEvent;
  try{event=eventSchema.parse(provider.parseWebhook(raw)) as PaymentEvent;}catch{return Response.json({error:'Invalid provider event'},{status:400});}
  try{
    const output=await db.transaction(async tx=>{
      const inserted=await tx.query("INSERT INTO webhook_events(provider,provider_event_id,event_type,payload_json,status,received_at) VALUES(?,?,?,?, 'received',?) ON CONFLICT(provider,provider_event_id) DO NOTHING RETURNING provider_event_id",process.env.PAYMENT_PROVIDER||'mock',event.eventId,event.type,JSON.stringify(event),timestamp());
      if(!inserted.rows.length)return {duplicate:true};
      const result=await tx.query('SELECT m.*,p.merchant_id,p.status as policy_status FROM mandates m JOIN policies p ON p.id=m.policy_id WHERE m.provider_reference=?',event.mandateReference);const mandate=result.rows[0];
      if(!mandate)throw new Error('Mandate reference not found');
      if(event.type==='mandate.activated'){
        if(mandate.status==='cancelled'||mandate.policy_status==='cancelled'){
          await tx.query("UPDATE webhook_events SET status='processed',processed_at=? WHERE provider=? AND provider_event_id=?",timestamp(),process.env.PAYMENT_PROVIDER||'mock',event.eventId);
          await tx.query('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)',newId('audit'),'payment_provider','stale_mandate_activation_ignored','mandate',mandate.id,JSON.stringify({eventId:event.eventId}),timestamp());
          return {duplicate:false,ignored:true};
        }
        const due=nextDueDate(new Date(),mandate.frequency);await tx.query("UPDATE mandates SET status='active',next_collection_at=? WHERE id=?",due,mandate.id);await tx.query("UPDATE policies SET status='awaiting_first_payment' WHERE id=?",mandate.policy_id);
        await tx.query("INSERT INTO notification_outbox(id,merchant_id,type,title,body,status,created_at) VALUES(?,?,'mandate_active','AutoPay enabled','Your recurring mandate is active; the first scheduled premium is pending.','pending',?)",newId('notification'),mandate.merchant_id,timestamp());
        await tx.query('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,created_at) VALUES(?,?,?,?,?,?)',newId('audit'),'payment_provider','mandate_activated','mandate',mandate.id,timestamp());
      }else if(event.type==='mandate.cancelled'){
        await tx.query("UPDATE mandates SET status='cancelled',next_collection_at=NULL WHERE id=?",mandate.id);await tx.query("UPDATE policies SET status='cancelled' WHERE id=?",mandate.policy_id);
        await tx.query("INSERT INTO notification_outbox(id,merchant_id,type,title,body,status,created_at) VALUES(?,?,'mandate_cancelled','AutoPay cancelled','Your recurring mandate was cancelled.','pending',?)",newId('notification'),mandate.merchant_id,timestamp());
        await tx.query('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,created_at) VALUES(?,?,?,?,?,?)',newId('audit'),'payment_provider','mandate_cancelled','mandate',mandate.id,timestamp());
      }else{
        if(!event.idempotencyKey||!event.paymentReference||event.amountPaise!==mandate.amount_paise)throw new Error('Collection event does not match a pending payment attempt');
        const attempt=await tx.query('SELECT id FROM payment_attempts WHERE idempotency_key=? AND mandate_id=?',event.idempotencyKey,mandate.id);if(!attempt.rows.length)throw new Error('Payment attempt not found');
        await finalizePayment(tx,{idempotencyKey:event.idempotencyKey,providerReference:event.paymentReference,status:event.type==='collection.succeeded'?'succeeded':'failed'});
      }
      await tx.query("UPDATE webhook_events SET status='processed',processed_at=? WHERE provider=? AND provider_event_id=?",timestamp(),process.env.PAYMENT_PROVIDER||'mock',event.eventId);
      return {duplicate:false,processed:true};
    });
    return Response.json(output);
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Webhook processing failed'},{status:400});}
}
