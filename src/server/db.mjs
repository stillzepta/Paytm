import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dataDir = join(process.cwd(), '.data');
mkdirSync(dataDir, {recursive:true, mode:0o700});
export const db = new DatabaseSync(join(dataDir, 'dukaan-suraksha.sqlite'));
db.exec('PRAGMA busy_timeout = 10000');
db.exec('PRAGMA foreign_keys = ON');
db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)');
db.exec('BEGIN IMMEDIATE');
try {
  const applied = db.prepare('SELECT version FROM schema_migrations WHERE version = 1').get();
  if (!applied) {
    db.exec(readFileSync(join(process.cwd(), 'db/migrations/001_insurance_workflow.sql'), 'utf8'));
    db.prepare('INSERT INTO schema_migrations(version, applied_at) VALUES(1, ?)').run(new Date().toISOString());
  }
  db.exec('COMMIT');
} catch (error) { db.exec('ROLLBACK'); throw error; }

export function newId(prefix) { return `${prefix}_${crypto.randomUUID()}`; }
export function timestamp() { return new Date().toISOString(); }
/** @param {unknown} [details] */
export function writeAudit(actorId, action, entityType, entityId, details = null) {
  db.prepare('INSERT INTO audit_events(id, actor_id, action, entity_type, entity_id, details, created_at) VALUES(?,?,?,?,?,?,?)')
    .run(newId('audit'), actorId, action, entityType, entityId, details ? JSON.stringify(details) : null, timestamp());
}
db.prepare('INSERT OR IGNORE INTO merchants(id,name,type,city,created_at) VALUES(?,?,?,?,?)')
  .run('merchant_demo','Demo Kirana Store','kirana','Jaipur',timestamp());
