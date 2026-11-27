ALTER TABLE orders
  DROP CONSTRAINT orders_payment_status_check,
  ADD CONSTRAINT orders_payment_status_check
    CHECK (payment_status IN ('pending', 'paid', 'failed', 'cancelled', 'refunded')),
  ADD COLUMN toss_profile text,
  ADD COLUMN toss_payment_key text UNIQUE,
  ADD COLUMN toss_method text,
  ADD COLUMN toss_approved_at timestamptz;

CREATE INDEX orders_toss_pending_idx ON orders (number)
  WHERE payment_status = 'pending' AND toss_payment_key IS NOT NULL;
