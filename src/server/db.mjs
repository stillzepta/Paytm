import { DatabaseSync } from 'node:sqlite';
import { mkdirSync,readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';

const dataDir=join(process.cwd(),'.data');
const globals=globalThis;
const postgres=process.env.DATABASE_URL?(globals.__dukaanPostgres??=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='false'?false:{rejectUnauthorized:true},max:10})):null;
if(!postgres)mkdirSync(dataDir,{recursive:true,mode:0o700});
const sqlite=postgres?null:(globals.__dukaanSqlite??=new DatabaseSync(join(dataDir,'dukaan-suraksha.sqlite')));
if(sqlite){sqlite.exec('PRAGMA busy_timeout=10000');sqlite.exec('PRAGMA foreign_keys=ON');}
let ready;
async function initialize(){
  if(process.env.NODE_ENV==='production'&&!postgres)throw new Error('DATABASE_URL is required in production');
  const migrations=['001_insurance_workflow.sql','002_payment_operations.sql','003_payment_status.sql','004_manual_upi_payments.sql'];
  if(postgres){
    await postgres.query('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY,applied_at TEXT NOT NULL)');
    const client=await postgres.connect();
    try{
      await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(749203104)');
      for(let i=0;i<migrations.length;i++){
        const version=i+1;const exists=await client.query('SELECT version FROM schema_migrations WHERE version=$1',[version]);
        if(exists.rowCount===0){await client.query(readFileSync(join(process.cwd(),'db/migrations',migrations[i]),'utf8'));await client.query('INSERT INTO schema_migrations(version,applied_at) VALUES($1,$2)',[version,new Date().toISOString()]);}
      }
      await client.query("INSERT INTO merchants(id,name,type,city,created_at) VALUES('merchant_demo','Demo Kirana Store','kirana','Jaipur',$1) ON CONFLICT(id) DO NOTHING",[new Date().toISOString()]);
      await client.query('COMMIT');
    }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  }else{
    sqlite.exec('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY,applied_at TEXT NOT NULL)');
    sqlite.exec('BEGIN IMMEDIATE');
    try{
      for(let i=0;i<migrations.length;i++){
        const version=i+1;const exists=sqlite.prepare('SELECT version FROM schema_migrations WHERE version=?').get(version);
        if(!exists){sqlite.exec(readFileSync(join(process.cwd(),'db/migrations',migrations[i]),'utf8'));sqlite.prepare('INSERT INTO schema_migrations(version,applied_at) VALUES(?,?)').run(version,new Date().toISOString());}
      }
      sqlite.prepare('INSERT OR IGNORE INTO merchants(id,name,type,city,created_at) VALUES(?,?,?,?,?)').run('merchant_demo','Demo Kirana Store','kirana','Jaipur',new Date().toISOString());
      sqlite.exec('COMMIT');
    }catch(e){sqlite.exec('ROLLBACK');throw e;}
  }
}
function ensureReady(){if(!globals.__dukaanSchemaReady)globals.__dukaanSchemaReady=initialize();ready=globals.__dukaanSchemaReady;return ready;}
function pgSql(sql){let n=0;return sql.replace(/\?/g,()=>`$${++n}`);}
async function run(sql,params=[],client=null){
  await ensureReady();
  if(postgres){const out=await (client||postgres).query(pgSql(sql),params);return {rows:out.rows,rowCount:out.rowCount||0};}
  const statement=sqlite.prepare(sql);const isRead=/^\s*(SELECT|PRAGMA|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql);
  if(isRead){const rows=statement.all(...params);return {rows,rowCount:rows.length};}
  const out=statement.run(...params);return {rows:[],rowCount:Number(out.changes)||0};
}
export const db={
  query:run,
  prepare(sql){return {get:async(...params)=>(await run(sql,params)).rows[0],all:async(...params)=>(await run(sql,params)).rows,run:async(...params)=>run(sql,params)};},
  /** @param {(tx:{query:(sql:string,...params:any[])=>Promise<{rows:any[],rowCount:number}>})=>Promise<unknown>} callback */
  async transaction(callback){
    await ensureReady();
    if(postgres){const client=await postgres.connect();try{await client.query('BEGIN');const result=await callback({query:(sql,...params)=>run(sql,params,client)});await client.query('COMMIT');return result;}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}}
    sqlite.exec('BEGIN IMMEDIATE');try{const result=await callback({query:(sql,...params)=>runLocal(sql,params)});sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}
  }
};
function runLocal(sql,params=[]){const statement=sqlite.prepare(sql);if(/^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)){const rows=statement.all(...params);return {rows,rowCount:rows.length};}const out=statement.run(...params);return {rows:[],rowCount:Number(out.changes)||0};}
export function newId(prefix){return `${prefix}_${crypto.randomUUID()}`;}
export function timestamp(){return new Date().toISOString();}
/** @param {unknown} [details] */
export async function writeAudit(actorId,action,entityType,entityId,details=null){
  await run('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)',[newId('audit'),actorId,action,entityType,entityId,details?JSON.stringify(details):null,timestamp()]);
}
export async function notifyMerchant(merchantId,type,title,body){
  await run('INSERT INTO notification_outbox(id,merchant_id,type,title,body,status,created_at) VALUES(?,?,?,?,?,\'pending\',?)',[newId('notification'),merchantId,type,title,body,timestamp()]);
}
