import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db,newId,timestamp,writeAudit } from '@/server/db.mjs';
const schema=z.object({policyId:z.string(),incidentType:z.string().min(2).max(100),description:z.string().min(10).max(3000),incidentAt:z.string().datetime(),estimatedLossPaise:z.number().int().nonnegative().max(100_000_000_000),evidence:z.array(z.object({storageRef:z.string(),fileName:z.string(),mimeType:z.string()})).min(1).max(10)});
export function GET(req:Request){
  const auth=requireRole(req,['merchant']);if(auth.error)return auth.error;
  const claims=db.prepare('SELECT * FROM claims WHERE merchant_id=? ORDER BY created_at DESC').all(auth.session!.sub) as {id:string}[];
  const result=claims.map(claim=>({...claim,evidence:db.prepare('SELECT id,file_name as fileName,mime_type as mimeType FROM claim_evidence WHERE claim_id=?').all(claim.id)}));
  return Response.json({claims:result},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(req:Request){
  const auth=requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const data=schema.parse(await req.json());const policy=db.prepare("SELECT id FROM policies WHERE id=? AND merchant_id=? AND status='active'").get(data.policyId,auth.session!.sub);
    if(!policy)return Response.json({error:'An active policy owned by this merchant is required.'},{status:409});
    const uploads=data.evidence.map(e=>db.prepare('SELECT id,file_name,mime_type FROM claim_evidence WHERE id=? AND merchant_id=?').get(e.storageRef.replace(/^evidence:/,''),auth.session!.sub) as {id:string;file_name:string;mime_type:string}|undefined);
    if(uploads.some((u,i)=>!u||u.file_name!==data.evidence[i].fileName||u.mime_type!==data.evidence[i].mimeType))return Response.json({error:'Evidence must match verified uploads owned by this merchant.'},{status:400});
    const id=newId('claim');const created=timestamp();db.exec('BEGIN IMMEDIATE');
    try{
      db.prepare("INSERT INTO claims(id,policy_id,merchant_id,incident_type,description,incident_at,estimated_loss_paise,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'submitted',?,?)").run(id,data.policyId,auth.session!.sub,data.incidentType,data.description,data.incidentAt,data.estimatedLossPaise,created,created);
      for(const upload of uploads)db.prepare('UPDATE claim_evidence SET claim_id=? WHERE id=?').run(id,upload!.id);
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e;}
    writeAudit(auth.session!.sub,'claim_submitted','claim',id);
    return Response.json({claim:{id,status:'submitted',createdAt:created},nextStep:'An administrator will review this claim.'},{status:201});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid claim request'},{status:400});}
}
