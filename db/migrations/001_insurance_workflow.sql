CREATE TABLE IF NOT EXISTS merchants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  city TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS policies (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(id),
  plan_id TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily','weekly','monthly','yearly')),
  premium_paise INTEGER NOT NULL CHECK (premium_paise >= 0),
  status TEXT NOT NULL CHECK (status IN ('awaiting_mandate','awaiting_first_payment','active','payment_failed','cancelled')),
  mandate_id TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mandates (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL UNIQUE REFERENCES policies(id),
  frequency TEXT NOT NULL CHECK (frequency IN ('daily','weekly','monthly','yearly')),
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  status TEXT NOT NULL CHECK (status IN ('authorization_pending','active','paused','cancelled')),
  provider_reference TEXT NOT NULL,
  next_collection_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS premium_payments (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL REFERENCES policies(id),
  mandate_id TEXT NOT NULL REFERENCES mandates(id),
  amount_paise INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('succeeded','failed')),
  provider_reference TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS claims (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL REFERENCES policies(id),
  merchant_id TEXT NOT NULL REFERENCES merchants(id),
  incident_type TEXT NOT NULL,
  description TEXT NOT NULL,
  incident_at TEXT NOT NULL,
  estimated_loss_paise INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('submitted','in_review','needs_information','approved','rejected','payout_processing','paid')),
  admin_note TEXT,
  payout_reference TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS claim_evidence (
  id TEXT PRIMARY KEY,
  claim_id TEXT REFERENCES claims(id),
  merchant_id TEXT NOT NULL REFERENCES merchants(id),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_path TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS policies_merchant_idx ON policies(merchant_id);
CREATE INDEX IF NOT EXISTS claims_merchant_idx ON claims(merchant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS evidence_claim_idx ON claim_evidence(claim_id);
CREATE INDEX IF NOT EXISTS audit_created_idx ON audit_events(created_at DESC);
