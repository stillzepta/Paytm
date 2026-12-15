import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db,newId,timestamp,writeAudit } from '@/server/db.mjs';

const schema=z.object({policyId:z.string().min(1)});
function makeUpiLink(vpa:string,amountPaise:number,reference:string){
  const params=new URLSearchParams({pa:vpa,am:(amountPaise/100).toFixed(2),tr:reference,tn:'Insurance premium',cu:'INR'});
  return `upi://pay?${params.toString()}`;
}

export async function POST(req:Request){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  if(process.env.NODE_ENV==='production'||process.env.PAYMENT_PROVIDER!=='upi-manual')return Response.json({error:'Manual UPI is a local prototype mode. Configure an approved merchant gateway for production.'},{status:409});
  const vpa=(process.env.MERCHANT_UPI_ID||'').trim();
  if(!/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(vpa))return Response.json({error:'Set a valid merchant UPI ID in MERCHANT_UPI_ID.'},{status:503});
  try{
    const {policyId}=schema.parse(await req.json());
    const policy=await db.prepare('SELECT id,merchant_id,frequency,premium_paise,status,payment_status FROM policies WHERE id=? AND merchant_id=?').get(policyId,auth.session!.sub) as {id:string;merchant_id:string;frequency:string;premium_paise:number;status:string;payment_status:string}|undefined;
    if(!policy)return Response.json({error:'Policy not found'},{status:404});
    if(policy.status==='cancelled'||policy.payment_status==='paid')return Response.json({error:'This policy is not awaiting payment.'},{status:409});
    let intent=await db.prepare("SELECT id,payment_reference,amount_paise,status FROM manual_upi_payments WHERE policy_id=? AND status='pending' ORDER BY created_at DESC LIMIT 1").get(policy.id) as {id:string;payment_reference:string;amount_paise:number;status:string}|undefined;
    if(!intent){
      const id=newId('upi');const reference=`DS${crypto.randomUUID().replaceAll('-','').slice(0,20).toUpperCase()}`;const created=timestamp();
      await db.transaction(async tx=>{
        await tx.query("INSERT INTO manual_upi_payments(id,policy_id,merchant_id,amount_paise,payment_reference,status,created_at,updated_at) VALUES(?,?,?,?,?,'pending',?,?)",id,policy.id,auth.session!.sub,policy.premium_paise,reference,created,created);
        await tx.query("UPDATE policies SET payment_status='pending' WHERE id=?",policy.id);
      });
      intent={id,payment_reference:reference,amount_paise:policy.premium_paise,status:'pending'};
      await writeAudit(auth.session!.sub,'manual_upi_payment_requested','policy',policy.id,{paymentReference:reference,amountPaise:intent.amount_paise});
    }
    return Response.json({payment:{id:intent.id,policyId:policy.id,reference:intent.payment_reference,amountPaise:intent.amount_paise,status:intent.status},upiId:vpa,upiUrl:makeUpiLink(vpa,intent.amount_paise,intent.payment_reference),notice:'One-time UPI transfer only. Payment remains pending until an administrator verifies the credit in the receiving account.'},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Could not create UPI payment request'},{status:400});}
}
