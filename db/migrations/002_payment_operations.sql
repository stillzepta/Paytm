ALTER TABLE mandates ADD COLUMN retry_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE claim_evidence ADD COLUMN storage_ref TEXT;
UPDATE claim_evidence SET storage_ref='file:' || file_path WHERE storage_ref IS NULL;
CREATE TABLE IF NOT EXISTS payment_attempts (
  id TEXT PRIMARY KEY,
  mandate_id TEXT NOT NULL REFERENCES mandates(id),
  idempotency_key TEXT NOT NULL UNIQUE,
  due_at TEXT NOT NULL,
  attempt_no INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','submitted','succeeded','failed')),
  provider_reference TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS webhook_events (
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('received','processed','rejected')),
  received_at TEXT NOT NULL,
  processed_at TEXT,
  PRIMARY KEY(provider,provider_event_id)
);
CREATE TABLE IF NOT EXISTS notification_outbox (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(id),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','sent','failed')),
  created_at TEXT NOT NULL,
  sent_at TEXT
);
CREATE TABLE IF NOT EXISTS reconciliation_runs (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  summary_json TEXT
);
CREATE INDEX IF NOT EXISTS payment_attempts_due_idx ON payment_attempts(status,due_at);
CREATE INDEX IF NOT EXISTS notification_outbox_merchant_idx ON notification_outbox(merchant_id,created_at DESC);
CREATE INDEX IF NOT EXISTS webhook_events_status_idx ON webhook_events(status,received_at);
