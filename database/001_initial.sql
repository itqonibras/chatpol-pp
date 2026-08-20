CREATE TABLE IF NOT EXISTS webhook_events (
  event_id text PRIMARY KEY,
  event_type text,
  scope_hash text,
  event_timestamp timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  last_received_at timestamptz NOT NULL DEFAULT now(),
  delivery_attempts integer NOT NULL DEFAULT 1 CHECK (delivery_attempts > 0),
  was_redelivered boolean NOT NULL DEFAULT false,
  processed_at timestamptz
);

CREATE TABLE IF NOT EXISTS scopes (
  scope_hash text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('user','group','room')),
  display_name text NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  raw_scope_id text,
  observation_started_at timestamptz NOT NULL DEFAULT now(),
  first_enforcement_period_start timestamptz NOT NULL DEFAULT now(),
  registry_complete boolean NOT NULL DEFAULT false,
  registry_source text NOT NULL DEFAULT 'webhook',
  member_count_reported integer,
  is_active boolean NOT NULL DEFAULT true,
  left_at timestamptz,
  weekly_minimum integer NOT NULL DEFAULT 10 CHECK (weekly_minimum > 0)
);

CREATE TABLE IF NOT EXISTS participants (
  scope_hash text NOT NULL REFERENCES scopes(scope_hash) ON DELETE CASCADE,
  user_hash text NOT NULL,
  display_name text NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  raw_user_id text,
  first_known_at timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true,
  left_at timestamptz,
  eligible_from timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope_hash,user_hash)
);

CREATE TABLE IF NOT EXISTS message_events (
  message_id text PRIMARY KEY,
  scope_hash text NOT NULL,
  user_hash text NOT NULL,
  message_type text NOT NULL,
  occurred_at timestamptz NOT NULL,
  is_unsent boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS message_events_scope_time_idx ON message_events(scope_hash,occurred_at DESC) WHERE NOT is_unsent;
CREATE INDEX IF NOT EXISTS webhook_events_scope_received_idx ON webhook_events(scope_hash,last_received_at DESC);

CREATE TABLE IF NOT EXISTS member_memberships (
  scope_hash text NOT NULL REFERENCES scopes(scope_hash) ON DELETE CASCADE,
  user_hash text NOT NULL,
  active_from timestamptz NOT NULL,
  active_until timestamptz,
  eligible_from timestamptz NOT NULL,
  source text NOT NULL,
  PRIMARY KEY(scope_hash,user_hash,active_from)
);

CREATE INDEX IF NOT EXISTS memberships_scope_period_idx ON member_memberships(scope_hash,active_from,active_until,eligible_from);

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
