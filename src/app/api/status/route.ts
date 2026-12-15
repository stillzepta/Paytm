import {currentStatus} from '../../../server/protection.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 try {const input=await request.json();if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Enter shop and policy details.');return Response.json(currentStatus(input),{headers:{'Cache-Control':'no-store'}})}
 catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid status request'},{status:400})}
}
