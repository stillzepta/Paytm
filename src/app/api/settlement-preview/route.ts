import {preview} from '../../../server/protection.mjs';
export async function POST(request:Request){try{return Response.json(preview(await request.json()))}catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid request'},{status:400})}}
