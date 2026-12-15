import { createHmac, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet,jwtVerify } from 'jose';
import { NextResponse } from 'next/server';
export type Role = 'merchant' | 'admin';
export type Session = { sub:string; role:Role; email:string; exp:number };
const cookieName = 'dukaan_session';
let remoteKeys: ReturnType<typeof createRemoteJWKSet>|undefined;
function secret() { return process.env.APP_SECRET || (process.env.NODE_ENV === 'development' ? 'local-only-demo-secret-change-me' : ''); }
function signature(payload:string) { return createHmac('sha256', secret()).update(payload).digest('base64url'); }
export function issueSession(value: Omit<Session,'exp'>) {
  if(process.env.NODE_ENV==='production')throw new Error('Demo sessions are disabled in production');
  if (!secret()) throw new Error('APP_SECRET is required');
  const payload = Buffer.from(JSON.stringify({...value, exp:Date.now()+8*60*60*1000})).toString('base64url');
  const response = NextResponse.json({user:value});
  response.cookies.set(cookieName, `${payload}.${signature(payload)}`, {httpOnly:true, sameSite:'lax', secure:false, path:'/', maxAge:8*60*60});
  return response;
}
export async function sessionFrom(req:Request):Promise<Session|null> {
  if(process.env.AUTH_MODE==='oidc'){
    const bearer=req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
    if(!bearer||!process.env.OIDC_ISSUER||!process.env.OIDC_AUDIENCE||!process.env.OIDC_JWKS_URL)return null;
    try{
      remoteKeys??=createRemoteJWKSet(new URL(process.env.OIDC_JWKS_URL));
      const {payload}=await jwtVerify(bearer,remoteKeys,{issuer:process.env.OIDC_ISSUER,audience:process.env.OIDC_AUDIENCE});
      if(typeof payload.exp!=='number'||typeof payload.sub!=='string'||!payload.sub)return null;
      const roleClaim=String(payload[process.env.OIDC_ROLE_CLAIM||'role']||'');if(roleClaim!=='merchant'&&roleClaim!=='admin')return null;
      const merchantClaim=String(payload[process.env.OIDC_MERCHANT_ID_CLAIM||'merchant_id']||'');
      if(roleClaim==='merchant'&&!merchantClaim)return null;
      return {sub:roleClaim==='merchant'?merchantClaim:String(payload.sub||''),role:roleClaim,email:String(payload.email||''),exp:Number(payload.exp||0)*1000};
    }catch{return null;}
  }
  const raw = req.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(`${cookieName}=`))?.slice(cookieName.length+1);
  if (!raw || !secret()) return null;
  const [payload, sig] = raw.split('.'); if(!payload||!sig) return null;
  const expected=Buffer.from(signature(payload)); const actual=Buffer.from(sig);
  if(expected.length!==actual.length||!timingSafeEqual(expected,actual)) return null;
  try { const s=JSON.parse(Buffer.from(payload,'base64url').toString()) as Session; return s.exp>Date.now()?s:null; } catch { return null; }
}
export async function requireRole(req:Request, roles:Role[]) {
  if(process.env.NODE_ENV==='production'&&process.env.AUTH_MODE!=='oidc')return {session:null,error:NextResponse.json({error:'OIDC authentication must be configured in production'},{status:503})};
  const session=await sessionFrom(req);
  if(!session) return {session:null,error:NextResponse.json({error:'Sign in required'},{status:401})};
  if(!roles.includes(session.role)) return {session:null,error:NextResponse.json({error:'Not authorized'},{status:403})};
  return {session,error:null};
}
export function clearSession() {
  const response=NextResponse.json({ok:true});
  response.cookies.set(cookieName,'',{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:0});
  return response;
}
