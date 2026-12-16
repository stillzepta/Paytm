import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db,newId,notifyMerchant,timestamp,writeAudit } from '@/server/db.mjs';
const schema=z.object({policyId:z.string(),incidentType:z.string().min(2).max(100),description:z.string().min(10).max(3000),incidentAt:z.string().datetime(),estimatedLossPaise:z.number().int().nonnegative().max(100_000_000_000),evidence:z.array(z.object({storageRef:z.string(),fileName:z.string(),mimeType:z.string()})).min(1).max(10)});
export async function GET(req:Request){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  const claims=await db.prepare('SELECT * FROM claims WHERE merchant_id=? ORDER BY created_at DESC').all(auth.session!.sub) as {id:string}[];
  const result=await Promise.all(claims.map(async claim=>({...claim,evidence:await db.prepare('SELECT id,file_name as fileName,mime_type as mimeType FROM claim_evidence WHERE claim_id=?').all(claim.id)})));
  return Response.json({claims:result},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(req:Request){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const data=schema.parse(await req.json());const policy=await db.prepare("SELECT id,created_at FROM policies WHERE id=? AND merchant_id=? AND status='active'").get(data.policyId,auth.session!.sub) as {id:string;created_at:string}|undefined;
    if(!policy)return Response.json({error:'An active policy owned by this merchant is required.'},{status:409});
    const incidentTime=new Date(data.incidentAt).getTime();
    if(incidentTime>Date.now()+5*60*1000)return Response.json({error:'The incident date cannot be in the future.'},{status:400});
    if(incidentTime<new Date(policy.created_at).getTime())return Response.json({error:'The incident happened before this policy was created, so it cannot be claimed.'},{status:400});
    if(new Set(data.evidence.map(e=>e.storageRef)).size!==data.evidence.length)return Response.json({error:'Each evidence file can be attached only once.'},{status:400});
    const uploads=await Promise.all(data.evidence.map(e=>db.prepare('SELECT id,file_name,mime_type FROM claim_evidence WHERE id=? AND merchant_id=? AND claim_id IS NULL').get(e.storageRef.replace(/^evidence:/,''),auth.session!.sub) as Promise<{id:string;file_name:string;mime_type:string}|undefined>));
    if(uploads.some((u,i)=>!u||u.file_name!==data.evidence[i].fileName||u.mime_type!==data.evidence[i].mimeType))return Response.json({error:'Evidence must match verified uploads owned by this merchant.'},{status:400});
    const id=newId('claim');const created=timestamp();await db.transaction(async tx=>{
      await tx.query("INSERT INTO claims(id,policy_id,merchant_id,incident_type,description,incident_at,estimated_loss_paise,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'submitted',?,?)",id,data.policyId,auth.session!.sub,data.incidentType,data.description,data.incidentAt,data.estimatedLossPaise,created,created);
      for(const upload of uploads)await tx.query('UPDATE claim_evidence SET claim_id=? WHERE id=?',id,upload!.id);
    });
    await writeAudit(auth.session!.sub,'claim_submitted','claim',id);
    await notifyMerchant(auth.session!.sub,'claim_submitted','Claim received','Your claim was submitted and is waiting for review.');
    return Response.json({claim:{id,status:'submitted',createdAt:created},nextStep:'An administrator will review this claim.'},{status:201});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid claim request'},{status:400});}
}
