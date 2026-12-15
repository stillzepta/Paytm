import { randomUUID } from 'node:crypto';
import { mkdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { requireRole } from '@/server/auth';
import { db,newId,timestamp,writeAudit } from '@/server/db.mjs';
export const runtime='nodejs';
const MAX_BYTES=15*1024*1024;
function verified(type:string,b:Uint8Array){
  if(type==='image/jpeg')return b[0]===0xff&&b[1]===0xd8&&b[2]===0xff;
  if(type==='image/png')return b[0]===0x89&&new TextDecoder().decode(b.slice(1,4))==='PNG';
  if(type==='image/webp')return new TextDecoder().decode(b.slice(0,4))==='RIFF'&&new TextDecoder().decode(b.slice(8,12))==='WEBP';
  if(type==='video/mp4')return new TextDecoder().decode(b.slice(4,8))==='ftyp';
  return false;
}
export async function POST(req:Request){
  const auth=requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const form=await req.formData();const file=form.get('file');if(!(file instanceof File))return Response.json({error:'Attach one evidence file.'},{status:400});
    if(file.size<1||file.size>MAX_BYTES)return Response.json({error:'Evidence must be smaller than 15 MB.'},{status:400});
    const bytes=new Uint8Array(await file.arrayBuffer());if(!verified(file.type,bytes))return Response.json({error:'Supported verified formats: JPEG, PNG, WebP and MP4.'},{status:400});
    const id=randomUUID();const dir=join(process.cwd(),'.data','private-evidence');await mkdir(dir,{recursive:true,mode:0o700});const path=join(dir,`${id}.upload`);await writeFile(path,bytes,{flag:'wx',mode:0o600});
    const name=file.name.slice(0,160);const created=timestamp();
    db.prepare('INSERT INTO claim_evidence(id,merchant_id,file_name,mime_type,file_path,created_at) VALUES(?,?,?,?,?,?)').run(id,auth.session!.sub,name,file.type,path,created);
    const ref=`evidence:${id}`;writeAudit(auth.session!.sub,'evidence_uploaded','evidence',id);
    return Response.json({evidence:{storageRef:ref,fileName:name,mimeType:file.type},url:`/api/evidence/${id}`},{status:201});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Upload failed'},{status:400});}
}
