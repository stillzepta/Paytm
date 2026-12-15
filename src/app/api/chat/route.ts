import {answerChat,validateMessages} from '../../../server/chat.mjs';
export async function GET(){return Response.json({mode:process.env.GEMINI_API_KEY&&process.env.GEMINI_MODEL?'ai':'local-guide'},{headers:{'Cache-Control':'no-store'}})}
export async function POST(request:Request){
 let messages;
 try{const raw=await request.text();if(raw.length>40000)throw new Error('Conversation is too long.');messages=validateMessages(JSON.parse(raw).messages)}catch(e){return Response.json({error:e instanceof Error?e.message:'Invalid request'},{status:400})}
 try{return Response.json(await answerChat(messages,{key:process.env.GEMINI_API_KEY,model:process.env.GEMINI_MODEL}))}catch{return Response.json({error:'Assistant unavailable. Please retry. Your shop details have not changed.'},{status:502})}
}
