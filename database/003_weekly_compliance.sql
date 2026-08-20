-- Registry anggota, eligibility, dan idempotency report mingguan.
-- Aman dijalankan ulang setelah 001 dan 002.

ALTER TABLE scopes ADD COLUMN IF NOT EXISTS raw_scope_id text;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS observation_started_at timestamptz;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS first_enforcement_period_start timestamptz;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS registry_complete boolean NOT NULL DEFAULT false;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS registry_source text NOT NULL DEFAULT 'webhook';
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS member_count_reported integer;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS left_at timestamptz;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS weekly_minimum integer NOT NULL DEFAULT 10 CHECK (weekly_minimum > 0);

ALTER TABLE participants ADD COLUMN IF NOT EXISTS raw_user_id text;
ALTER TABLE participants ADD COLUMN IF NOT EXISTS first_known_at timestamptz;
ALTER TABLE participants ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
ALTER TABLE participants ADD COLUMN IF NOT EXISTS left_at timestamptz;
ALTER TABLE participants ADD COLUMN IF NOT EXISTS eligible_from timestamptz;

UPDATE scopes SET observation_started_at=COALESCE(
  observation_started_at,
  (SELECT min(m.occurred_at) FROM message_events m WHERE m.scope_hash=scopes.scope_hash),
  last_seen_at
);
UPDATE scopes SET first_enforcement_period_start=COALESCE(
  first_enforcement_period_start,
  ((date_trunc('week',observation_started_at AT TIME ZONE 'Asia/Jakarta') + interval '1 week') AT TIME ZONE 'Asia/Jakarta')
);
UPDATE participants SET first_known_at=COALESCE(
  first_known_at,
  (SELECT min(m.occurred_at) FROM message_events m WHERE m.scope_hash=participants.scope_hash AND m.user_hash=participants.user_hash),
  last_seen_at
);
UPDATE participants SET eligible_from=COALESCE(
  eligible_from,
  ((date_trunc('week',first_known_at AT TIME ZONE 'Asia/Jakarta') + interval '1 week') AT TIME ZONE 'Asia/Jakarta')
);

ALTER TABLE scopes ALTER COLUMN observation_started_at SET NOT NULL;
ALTER TABLE scopes ALTER COLUMN first_enforcement_period_start SET NOT NULL;
ALTER TABLE participants ALTER COLUMN first_known_at SET NOT NULL;
ALTER TABLE participants ALTER COLUMN eligible_from SET NOT NULL;

CREATE TABLE IF NOT EXISTS member_memberships (
  scope_hash text NOT NULL REFERENCES scopes(scope_hash) ON DELETE CASCADE,
  user_hash text NOT NULL,
  active_from timestamptz NOT NULL,
  active_until timestamptz,
  eligible_from timestamptz NOT NULL,
  source text NOT NULL,
  PRIMARY KEY(scope_hash,user_hash,active_from)
);

INSERT INTO member_memberships(scope_hash,user_hash,active_from,eligible_from,source)
SELECT scope_hash,user_hash,first_known_at,eligible_from,'migration'
FROM participants
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS memberships_scope_period_idx
  ON member_memberships(scope_hash,active_from,active_until,eligible_from);

CREATE TABLE IF NOT EXISTS weekly_reports (
  scope_hash text NOT NULL REFERENCES scopes(scope_hash) ON DELETE CASCADE,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  retry_key uuid NOT NULL,
  status text NOT NULL CHECK(status IN ('sending','sent','failed')),
  attempt_count integer NOT NULL DEFAULT 0,
  first_attempt_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  last_error_code text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(scope_hash,period_start)
);
