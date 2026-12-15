import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GetObjectCommand,PutObjectCommand,S3Client } from '@aws-sdk/client-s3';
const bucket=process.env.S3_BUCKET;
const s3=bucket?new S3Client({region:process.env.AWS_REGION||'ap-south-1'}):null;
export async function putEvidence(key:string,mimeType:string,bytes:Uint8Array){
  if(s3&&bucket){const mode=process.env.S3_SERVER_SIDE_ENCRYPTION==='aws:kms'?'aws:kms':'AES256';await s3.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:bytes,ContentType:mimeType,ServerSideEncryption:mode,SSEKMSKeyId:mode==='aws:kms'?process.env.S3_KMS_KEY_ID:undefined}));return `s3:${key}`;}
  if(process.env.NODE_ENV==='production')throw new Error('S3_BUCKET is required for private evidence storage in production');
  const path=join(process.cwd(),'.data','private-evidence',`${key.split('/').at(-1)}.upload`);await mkdir(join(process.cwd(),'.data','private-evidence'),{recursive:true,mode:0o700});await writeFile(path,bytes,{flag:'wx',mode:0o600});return `file:${path}`;
}
export async function getEvidence(storageRef:string){
  if(storageRef.startsWith('s3:')){
    if(!s3||!bucket)throw new Error('S3 storage is not configured');
    const result=await s3.send(new GetObjectCommand({Bucket:bucket,Key:storageRef.slice(3)}));if(!result.Body)throw new Error('Evidence object is empty');return new Uint8Array(await result.Body.transformToByteArray());
  }
  if(storageRef.startsWith('file:')&&process.env.NODE_ENV!=='production')return new Uint8Array(await readFile(storageRef.slice(5)));
  throw new Error('Unsupported private evidence storage reference');
}
