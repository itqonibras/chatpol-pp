-- Pengaturan per grup, daftar hukuman, dan riwayat pelanggaran/vonis mingguan.
-- Aman dijalankan ulang setelah 001, 002, 003, dan 004.

ALTER TABLE scopes ADD COLUMN IF NOT EXISTS compliance_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS punishment_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS reminder_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS weekly_report_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE scopes ADD COLUMN IF NOT EXISTS punishments jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS weekly_violations (
  scope_hash text NOT NULL REFERENCES scopes(scope_hash) ON DELETE CASCADE,
  period_start timestamptz NOT NULL,
  user_hash text NOT NULL,
  message_count integer NOT NULL DEFAULT 0,
  minimum_required integer NOT NULL DEFAULT 10,
  punishment_text text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done')),
  assigned_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope_hash, period_start, user_hash)
);

CREATE INDEX IF NOT EXISTS weekly_violations_scope_user_idx
  ON weekly_violations(scope_hash, user_hash);

CREATE INDEX IF NOT EXISTS weekly_violations_scope_status_idx
  ON weekly_violations(scope_hash, status, period_start DESC);
