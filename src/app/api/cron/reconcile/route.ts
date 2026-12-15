import { validCronRequest } from '@/server/cron-auth';
import { db,newId,timestamp } from '@/server/db.mjs';
import { paymentProvider } from '@/server/payment';
import { finalizePayment } from '@/server/payment/operations';
export const runtime='nodejs';
export async function POST(req:Request){
  if(!process.env.CRON_SECRET)return Response.json({error:'CRON_SECRET is not configured'},{status:503});
  if(!validCronRequest(req))return Response.json({error:'Unauthorized scheduler request'},{status:401});
  const runId=newId('reconcile');const started=timestamp();await db.prepare("INSERT INTO reconciliation_runs(id,status,started_at) VALUES(?,'running',?)").run(runId,started);
  try{
    const cutoff=new Date(Date.now()-10*60*1000).toISOString();const submitted=await db.prepare("SELECT * FROM payment_attempts WHERE status='submitted' AND created_at<=? ORDER BY created_at LIMIT 100").all(cutoff) as {id:string;idempotency_key:string;provider_reference:string}[];
    const provider=paymentProvider();let succeeded=0,failed=0,pending=0;
    for(const attempt of submitted){
      try{const status=await provider.getCollectionStatus(attempt.provider_reference);if(status==='pending'){pending++;continue;}
        await db.transaction(tx=>finalizePayment(tx,{idempotencyKey:attempt.idempotency_key,providerReference:attempt.provider_reference,status}));if(status==='succeeded')succeeded++;else failed++;
      }catch{pending++;}
    }
    const summary={examined:submitted.length,succeeded,failed,pending};await db.prepare("UPDATE reconciliation_runs SET status='completed',completed_at=?,summary_json=? WHERE id=?").run(timestamp(),JSON.stringify(summary),runId);
    return Response.json({runId,...summary});
  }catch(e){await db.prepare("UPDATE reconciliation_runs SET status='failed',completed_at=?,summary_json=? WHERE id=?").run(timestamp(),JSON.stringify({error:'Provider reconciliation unavailable'}),runId);return Response.json({error:e instanceof Error?e.message:'Reconciliation failed'},{status:503});}
}
