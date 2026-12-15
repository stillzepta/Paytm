import { z } from 'zod';
import { requireRole } from '@/server/auth';
import { db,timestamp,writeAudit } from '@/server/db.mjs';
const schema=z.object({name:z.string().trim().min(1).max(100),type:z.enum(['kirana','salon','retail']),city:z.string().trim().min(2).max(100)});
export async function POST(req:Request){
  const auth=await requireRole(req,['merchant']);if(auth.error)return auth.error;
  try{
    const input=schema.parse(await req.json());const created=timestamp();
    await db.prepare('INSERT INTO merchants(id,name,type,city,created_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,city=excluded.city').run(auth.session!.sub,input.name,input.type,input.city,created);
    await writeAudit(auth.session!.sub,'merchant_profile_saved','merchant',auth.session!.sub);
    return Response.json({merchant:{id:auth.session!.sub,...input}});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid merchant profile'},{status:400});}
}
