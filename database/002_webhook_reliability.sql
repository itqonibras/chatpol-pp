-- Jalankan setelah 001_initial.sql jika database sudah pernah dibuat.
-- Aman dijalankan ulang.

ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS event_type text;
ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS scope_hash text;
ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS event_timestamp timestamptz;
ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS last_received_at timestamptz;
ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS delivery_attempts integer;
ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS was_redelivered boolean;
ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS processed_at timestamptz;

UPDATE webhook_events
SET
  last_received_at=COALESCE(last_received_at,received_at),
  delivery_attempts=COALESCE(delivery_attempts,1),
  was_redelivered=COALESCE(was_redelivered,false),
  processed_at=COALESCE(processed_at,received_at)
WHERE
  last_received_at IS NULL OR delivery_attempts IS NULL OR
  was_redelivered IS NULL OR processed_at IS NULL;

ALTER TABLE webhook_events ALTER COLUMN last_received_at SET DEFAULT now();
ALTER TABLE webhook_events ALTER COLUMN last_received_at SET NOT NULL;
ALTER TABLE webhook_events ALTER COLUMN delivery_attempts SET DEFAULT 1;
ALTER TABLE webhook_events ALTER COLUMN delivery_attempts SET NOT NULL;
ALTER TABLE webhook_events ALTER COLUMN was_redelivered SET DEFAULT false;
ALTER TABLE webhook_events ALTER COLUMN was_redelivered SET NOT NULL;

CREATE INDEX IF NOT EXISTS webhook_events_scope_received_idx
  ON webhook_events(scope_hash,last_received_at DESC);
