import { sessionFrom } from '@/server/auth';
export async function GET(req:Request){const user=await sessionFrom(req);return user?Response.json({user}):Response.json({user:null},{status:401});}
