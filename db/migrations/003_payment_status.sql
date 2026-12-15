ALTER TABLE policies ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'unpaid'
  CHECK (payment_status IN ('unpaid','pending','paid','failed'));
UPDATE policies SET payment_status='paid' WHERE status='active';
