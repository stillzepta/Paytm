CREATE TABLE IF NOT EXISTS manual_upi_payments (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL REFERENCES policies(id),
  merchant_id TEXT NOT NULL REFERENCES merchants(id),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  payment_reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('pending','confirmed','rejected')),
  upi_reference TEXT UNIQUE,
  review_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  verified_by TEXT,
  verified_at TEXT
);
CREATE INDEX IF NOT EXISTS manual_upi_payments_status_idx ON manual_upi_payments(status,created_at);
