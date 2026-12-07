import { complianceTotals, getCompliance, type ComplianceSnapshot } from "@/lib/compliance";
import { db, hasDatabase } from "@/lib/db";
import { getGroupSettings } from "@/lib/group-settings";
import { formatPeriod, previousWeeklyPeriod, weeklyPeriodAt } from "@/lib/weekly";

export type RepeatViolator = {
  userHash: string;
  name: string;
  pictureUrl: string | null;
  violationCount: number;
  pendingPunishments: number;
};

export type ViolationRecord = {
  periodStart: string;
  periodLabel: string;
  userHash: string;
  name: string;
  pictureUrl: string | null;
  messageCount: number;
  minimumRequired: number;
  punishmentText: string | null;
  status: "pending" | "done";
  assignedAt: string | null;
  completedAt: string | null;
};

export const DEMO_REPEAT_VIOLATORS: RepeatViolator[] = [
  { userHash: "8", name: "Bagas", pictureUrl: null, violationCount: 5, pendingPunishments: 1 },
  { userHash: "7", name: "Raka", pictureUrl: null, violationCount: 3, pendingPunishments: 1 },
  { userHash: "6", name: "Dimas", pictureUrl: null, violationCount: 2, pendingPunishments: 0 },
  { userHash: "5", name: "Faiz", pictureUrl: null, violationCount: 1, pendingPunishments: 0 },
];

export const DEMO_VIOLATION_RECORDS: ViolationRecord[] = [
  {
    periodStart: "2026-08-16T17:00:00.000Z",
    periodLabel: "17-23 Agu 2026",
    userHash: "8",
    name: "Bagas",
    pictureUrl: null,
    messageCount: 0,
    minimumRequired: 10,
    punishmentText: null,
    status: "pending",
    assignedAt: null,
    completedAt: null,
  },
  {
    periodStart: "2026-08-16T17:00:00.000Z",
    periodLabel: "17-23 Agu 2026",
    userHash: "7",
    name: "Raka",
    pictureUrl: null,
    messageCount: 4,
    minimumRequired: 10,
    punishmentText: "Traktir kopi atau es teh pas nongkrong",
    status: "pending",
    assignedAt: "2026-08-24T01:00:00.000Z",
    completedAt: null,
  },
  {
    periodStart: "2026-08-09T17:00:00.000Z",
    periodLabel: "10-16 Agu 2026",
    userHash: "6",
    name: "Dimas",
    pictureUrl: null,
    messageCount: 6,
    minimumRequired: 10,
    punishmentText: "Bikin pantun minta maaf di grup",
    status: "done",
    assignedAt: "2026-08-17T02:00:00.000Z",
    completedAt: "2026-08-18T10:00:00.000Z",
  },
];

export async function syncViolationsForPeriod(snapshot: ComplianceSnapshot) {
  if (!hasDatabase() || !snapshot.enforced || !snapshot.complianceEnabled) return;
  const totals = complianceTotals(snapshot);
  if (!totals.pending.length) return;
  const sql = db();
  const periodStart = snapshot.period.start.toISOString();
  await sql.transaction((tx) =>
    totals.pending.map(
      (member) => tx`
        INSERT INTO weekly_violations(scope_hash, period_start, user_hash, message_count, minimum_required)
        VALUES(${snapshot.scopeHash}, ${periodStart}, ${member.userHash}, ${member.count}, ${snapshot.weeklyMinimum})
        ON CONFLICT(scope_hash, period_start, user_hash) DO NOTHING`,
    ),
  );
}

const backfilledScopes = new Set<string>();

export async function backfillHistoricalViolations(scopeHash: string, maxWeeks = 26) {
  if (!hasDatabase() || backfilledScopes.has(scopeHash)) return;
  const sql = db();
  const scopes = await sql`
    SELECT first_enforcement_period_start, compliance_enabled
    FROM scopes WHERE scope_hash=${scopeHash} LIMIT 1`;
  const scope = scopes[0];
  if (!scope || scope.compliance_enabled === false || !scope.first_enforcement_period_start) {
    backfilledScopes.add(scopeHash);
    return;
  }

  const firstEnforcedMs = new Date(String(scope.first_enforcement_period_start)).getTime();
  const existingRows = await sql`
    SELECT DISTINCT period_start FROM weekly_violations WHERE scope_hash=${scopeHash}`;
  const existingStarts = new Set(
    existingRows.map((row) => new Date(String(row.period_start)).getTime()),
  );

  let cursor = previousWeeklyPeriod(new Date());
  let scanned = 0;
  while (scanned < maxWeeks && cursor.start.getTime() >= firstEnforcedMs) {
    if (!existingStarts.has(cursor.start.getTime())) {
      const snapshot = await getCompliance(scopeHash, cursor);
      if (snapshot) {
        await syncViolationsForPeriod(snapshot);
      }
    }
    cursor = previousWeeklyPeriod(cursor.start);
    scanned++;
  }
  backfilledScopes.add(scopeHash);
}

export async function getRepeatViolators(scopeHash: string, limit = 20): Promise<RepeatViolator[]> {
  if (!hasDatabase()) return DEMO_REPEAT_VIOLATORS;
  const sql = db();
  try {
    const rows = await sql`
      SELECT v.user_hash, p.display_name, p.picture_url,
        count(*)::int AS violation_count,
        count(*) FILTER (WHERE v.status='pending' AND v.punishment_text IS NOT NULL)::int AS pending_punishments
      FROM weekly_violations v
      JOIN participants p ON p.scope_hash=v.scope_hash AND p.user_hash=v.user_hash
      WHERE v.scope_hash=${scopeHash}
      GROUP BY v.user_hash, p.display_name, p.picture_url
      ORDER BY violation_count DESC, pending_punishments DESC, p.display_name ASC
      LIMIT ${limit}`;
    return rows.map((row) => ({
      userHash: String(row.user_hash),
      name: String(row.display_name),
      pictureUrl: row.picture_url ? String(row.picture_url) : null,
      violationCount: Number(row.violation_count),
      pendingPunishments: Number(row.pending_punishments),
    }));
  } catch {
    return [];
  }
}

function toDate(value: unknown): Date {
  return value instanceof Date ? value : new Date(String(value));
}

export async function getViolationRecords(scopeHash: string, limit = 30): Promise<ViolationRecord[]> {
  if (!hasDatabase()) return DEMO_VIOLATION_RECORDS;
  const sql = db();
  try {
    const rows = await sql`
      SELECT v.period_start, v.user_hash, p.display_name, p.picture_url,
        v.message_count, v.minimum_required, v.punishment_text, v.status,
        v.assigned_at, v.completed_at
      FROM weekly_violations v
      JOIN participants p ON p.scope_hash=v.scope_hash AND p.user_hash=v.user_hash
      WHERE v.scope_hash=${scopeHash}
      ORDER BY v.period_start DESC, v.status ASC, p.display_name ASC
      LIMIT ${limit}`;
    return rows.map((row) => {
      const start = toDate(row.period_start);
      return {
        periodStart: start.toISOString(),
        periodLabel: formatPeriod(weeklyPeriodAt(start)),
        userHash: String(row.user_hash),
        name: String(row.display_name),
        pictureUrl: row.picture_url ? String(row.picture_url) : null,
        messageCount: Number(row.message_count),
        minimumRequired: Number(row.minimum_required),
        punishmentText: row.punishment_text ? String(row.punishment_text) : null,
        status: row.status === "done" ? "done" : "pending",
        assignedAt: row.assigned_at ? toDate(row.assigned_at).toISOString() : null,
        completedAt: row.completed_at ? toDate(row.completed_at).toISOString() : null,
      };
    });
  } catch {
    return [];
  }
}

export async function assignPunishment(
  scopeHash: string,
  periodStart: string,
  userHash: string,
  punishmentText: string,
) {
  const cleaned = punishmentText.trim().slice(0, 140);
  if (!cleaned || !hasDatabase()) return;
  const sql = db();
  await sql`
    INSERT INTO weekly_violations(scope_hash, period_start, user_hash, punishment_text, status, assigned_at)
    VALUES(${scopeHash}, ${periodStart}, ${userHash}, ${cleaned}, 'pending', now())
    ON CONFLICT(scope_hash, period_start, user_hash) DO UPDATE SET
      punishment_text=excluded.punishment_text,
      status='pending',
      assigned_at=now(),
      completed_at=NULL`;
}

export type SpinResultItem = {
  userHash: string;
  name: string;
  punishmentText: string;
};

export type ExecuteSpinOutcome =
  | { ok: true; periodStart: string; periodLabel: string; spinToken: string; results: SpinResultItem[] }
  | { ok: false; reason: "disabled" | "no_violators" | "already_spun"; justSpun?: boolean };

export async function executeWeeklyPunishmentSpin(
  scopeHash: string,
  periodStartIso: string,
): Promise<ExecuteSpinOutcome> {
  const settings = await getGroupSettings(scopeHash);
  if (!settings.complianceEnabled || !settings.punishmentEnabled || !settings.punishments.length) {
    return { ok: false, reason: "disabled" };
  }

  const periodDate = new Date(periodStartIso);
  const periodLabel = formatPeriod(weeklyPeriodAt(periodDate));

  if (!hasDatabase()) {
    const demoTargets = DEMO_VIOLATION_RECORDS.filter(
      (r) => r.periodStart === periodStartIso,
    );
    if (!demoTargets.length) return { ok: false, reason: "no_violators" };
    if (demoTargets.some((r) => Boolean(r.punishmentText))) {
      return { ok: false, reason: "already_spun" };
    }
    const results = demoTargets.map((r) => ({
      userHash: r.userHash,
      name: r.name,
      punishmentText:
        settings.punishments[Math.floor(Math.random() * settings.punishments.length)],
    }));
    return { ok: true, periodStart: periodStartIso, periodLabel, spinToken: String(Date.now()), results };
  }

  const sql = db();
  const period = weeklyPeriodAt(periodDate);
  const weekPunished = await sql`
    SELECT max(assigned_at) AS latest_assigned_at
    FROM weekly_violations
    WHERE scope_hash=${scopeHash}
      AND period_start >= ${period.start.toISOString()}
      AND period_start < ${period.endExclusive.toISOString()}
      AND punishment_text IS NOT NULL`;
  if (weekPunished[0]?.latest_assigned_at) {
    const assignedMs = toDate(weekPunished[0].latest_assigned_at).getTime();
    return { ok: false, reason: "already_spun", justSpun: Date.now() - assignedMs < 30_000 };
  }

  const rows = await sql`
    SELECT v.user_hash, p.display_name, v.punishment_text, v.assigned_at
    FROM weekly_violations v
    JOIN participants p ON p.scope_hash=v.scope_hash AND p.user_hash=v.user_hash
    WHERE v.scope_hash=${scopeHash}
      AND v.period_start >= (${periodStartIso}::timestamptz - interval '1 second')
      AND v.period_start <= (${periodStartIso}::timestamptz + interval '1 second')
    ORDER BY p.display_name ASC`;

  if (!rows.length) {
    return { ok: false, reason: "no_violators" };
  }
  if (rows.some((row) => row.punishment_text != null)) {
    const recent = rows.some(
      (row) => row.assigned_at && Date.now() - toDate(row.assigned_at).getTime() < 30_000,
    );
    return { ok: false, reason: "already_spun", justSpun: recent };
  }

  const results: SpinResultItem[] = rows.map((row) => ({
    userHash: String(row.user_hash),
    name: String(row.display_name),
    punishmentText:
      settings.punishments[Math.floor(Math.random() * settings.punishments.length)],
  }));

  const lockKey = `spin:${scopeHash}:${period.key}`;
  const txResults = await sql.transaction((tx) => [
    tx`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
    ...results.map(
      (item) => tx`
        UPDATE weekly_violations
        SET punishment_text=${item.punishmentText},
            status='pending',
            assigned_at=now(),
            completed_at=NULL
        WHERE scope_hash=${scopeHash}
          AND period_start >= (${periodStartIso}::timestamptz - interval '1 second')
          AND period_start <= (${periodStartIso}::timestamptz + interval '1 second')
          AND user_hash=${item.userHash}
          AND punishment_text IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM weekly_violations w2
            WHERE w2.scope_hash=${scopeHash}
              AND w2.period_start >= ${period.start.toISOString()}
              AND w2.period_start < ${period.endExclusive.toISOString()}
              AND NOT (
                w2.period_start >= (${periodStartIso}::timestamptz - interval '1 second')
                AND w2.period_start <= (${periodStartIso}::timestamptz + interval '1 second')
              )
              AND w2.punishment_text IS NOT NULL
          )
        RETURNING user_hash`,
    ),
  ]);

  const updated = txResults.slice(1);
  const anyUpdated = updated.some((res) => res.length > 0);
  if (!anyUpdated) {
    return { ok: false, reason: "already_spun", justSpun: true };
  }

  return { ok: true, periodStart: periodStartIso, periodLabel, spinToken: String(Date.now()), results };
}

export async function getPendingPunishments(scopeHash: string, limit = 15): Promise<ViolationRecord[]> {
  const all = await getViolationRecords(scopeHash, limit * 2);
  return all.filter((r) => Boolean(r.punishmentText) && r.status === "pending").slice(0, limit);
}

export async function getUserPendingPunishments(
  scopeHash: string,
  userHash: string,
  limit = 5,
): Promise<ViolationRecord[]> {
  const pending = await getPendingPunishments(scopeHash, 30);
  return pending.filter((r) => r.userHash === userHash).slice(0, limit);
}

export async function getUserPendingPunishment(
  scopeHash: string,
  userHash: string,
  periodStartIso?: string | null,
): Promise<ViolationRecord | null> {
  const pending = await getPendingPunishments(scopeHash, 30);
  if (periodStartIso) {
    const targetMs = new Date(periodStartIso).getTime();
    const matched = pending.find(
      (r) =>
        r.userHash === userHash &&
        Math.abs(new Date(r.periodStart).getTime() - targetMs) <= 1_000,
    );
    if (matched) return matched;
  }
  return pending.find((r) => r.userHash === userHash) ?? null;
}

export type VerifyPunishmentOutcome =
  | { ok: true; violatorName: string; punishmentText: string }
  | { ok: false; reason: "self_verify" | "not_found" | "already_done"; justDone?: boolean };

export async function verifyPunishmentDone(
  scopeHash: string,
  periodStartIso: string,
  targetUserHash: string,
  verifierUserHash: string,
): Promise<VerifyPunishmentOutcome> {
  if (targetUserHash === verifierUserHash) {
    return { ok: false, reason: "self_verify" };
  }
  if (!hasDatabase()) {
    return { ok: true, violatorName: "Warga", punishmentText: "Hukuman demo" };
  }

  const sql = db();
  const lockKey = `verify:${scopeHash}:${periodStartIso}:${targetUserHash}`;
  const txResults = await sql.transaction((tx) => [
    tx`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
    tx`
      UPDATE weekly_violations
      SET status='done',
          completed_at=now()
      WHERE scope_hash=${scopeHash}
        AND period_start >= (${periodStartIso}::timestamptz - interval '1 second')
        AND period_start <= (${periodStartIso}::timestamptz + interval '1 second')
        AND user_hash=${targetUserHash}
        AND punishment_text IS NOT NULL
        AND status='pending'
      RETURNING punishment_text`,
  ]);

  const updated = txResults[1];
  if (updated.length > 0) {
    const names = await sql`
      SELECT display_name FROM participants
      WHERE scope_hash=${scopeHash} AND user_hash=${targetUserHash}
      LIMIT 1`;
    return {
      ok: true,
      violatorName: names[0]?.display_name ? String(names[0].display_name) : "Warga",
      punishmentText: String(updated[0].punishment_text),
    };
  }

  const existing = await sql`
    SELECT status, completed_at
    FROM weekly_violations
    WHERE scope_hash=${scopeHash}
      AND period_start >= (${periodStartIso}::timestamptz - interval '1 second')
      AND period_start <= (${periodStartIso}::timestamptz + interval '1 second')
      AND user_hash=${targetUserHash}
      AND punishment_text IS NOT NULL
    LIMIT 1`;

  if (!existing.length) {
    return { ok: false, reason: "not_found" };
  }
  const justDone = Boolean(
    existing[0].completed_at &&
      Date.now() - toDate(existing[0].completed_at).getTime() < 30_000,
  );
  return { ok: false, reason: "already_done", justDone };
}

export async function isWeekAlreadySpun(
  scopeHash: string,
  periodStartIso: string,
): Promise<boolean> {
  if (!hasDatabase()) return false;
  const sql = db();
  const period = weeklyPeriodAt(new Date(periodStartIso));
  const rows = await sql`
    SELECT 1 FROM weekly_violations
    WHERE scope_hash=${scopeHash}
      AND period_start >= ${period.start.toISOString()}
      AND period_start < ${period.endExclusive.toISOString()}
      AND punishment_text IS NOT NULL
    LIMIT 1`;
  return rows.length > 0;
}

export async function resetPeriodPunishments(
  scopeHash: string,
  periodStartIso: string,
): Promise<number> {
  if (!hasDatabase()) return 0;
  const sql = db();
  const period = weeklyPeriodAt(new Date(periodStartIso));
  const rows = await sql`
    UPDATE weekly_violations
    SET punishment_text=NULL,
        status='pending',
        assigned_at=NULL,
        completed_at=NULL
    WHERE scope_hash=${scopeHash}
      AND period_start >= ${period.start.toISOString()}
      AND period_start < ${period.endExclusive.toISOString()}
      AND punishment_text IS NOT NULL
    RETURNING user_hash`;
  return rows.length;
}

export async function setPunishmentStatus(
  scopeHash: string,
  periodStart: string,
  userHash: string,
  status: "pending" | "done",
) {
  if (!hasDatabase()) return;
  const sql = db();
  await sql`
    UPDATE weekly_violations
    SET status=${status},
        completed_at=${status === "done" ? new Date().toISOString() : null}
    WHERE scope_hash=${scopeHash}
      AND period_start >= (${periodStart}::timestamptz - interval '1 second')
      AND period_start <= (${periodStart}::timestamptz + interval '1 second')
      AND user_hash=${userHash}`;
}
