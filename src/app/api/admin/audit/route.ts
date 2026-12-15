import { requireRole } from '@/server/auth';
import { db } from '@/server/db.mjs';
export function GET(req:Request){const auth=requireRole(req,['admin']);if(auth.error)return auth.error;const events=db.prepare('SELECT id,actor_id as actor,action,entity_type as entityType,entity_id as entityId,details,created_at as createdAt FROM audit_events ORDER BY created_at DESC LIMIT 500').all();return Response.json({events});}
