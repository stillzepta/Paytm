import { timingSafeEqual } from 'node:crypto';
export function validCronRequest(req:Request){
  const secret=process.env.CRON_SECRET;const provided=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'');
  if(!secret||!provided)return false;const a=Buffer.from(secret);const b=Buffer.from(provided);return a.length===b.length&&timingSafeEqual(a,b);
}
