import { z } from 'zod';
import { issueSession } from '@/server/auth';
const schema=z.object({email:z.string().email(),password:z.string().min(1)});
export async function POST(req:Request){
  if(process.env.NODE_ENV==='production'||process.env.AUTH_MODE==='oidc')return Response.json({error:'Demo password login is disabled. Use the configured identity provider and send its access token as a Bearer token.'},{status:409});
  try{
    const {email,password}=schema.parse(await req.json()); const clean=email.toLowerCase();
    const merchantEmail=(process.env.DEMO_MERCHANT_EMAIL||'merchant@example.test').toLowerCase();
    const adminEmail=(process.env.DEMO_ADMIN_EMAIL||'admin@example.test').toLowerCase();
    if(clean===merchantEmail&&process.env.DEMO_MERCHANT_PASSWORD&&password===process.env.DEMO_MERCHANT_PASSWORD) return issueSession({sub:'merchant_demo',role:'merchant',email:clean});
    if(clean===adminEmail&&process.env.DEMO_ADMIN_PASSWORD&&password===process.env.DEMO_ADMIN_PASSWORD) return issueSession({sub:'admin_demo',role:'admin',email:clean});
    return Response.json({error:'Email or password is incorrect'},{status:401});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid request'},{status:400});}
}
