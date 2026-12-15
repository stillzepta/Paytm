import { sessionFrom } from '@/server/auth';
export function GET(req:Request){const user=sessionFrom(req);return user?Response.json({user}):Response.json({user:null},{status:401});}
