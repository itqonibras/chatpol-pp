import { db } from "@/lib/db";
import { complianceStatus, isEnforcedPeriod, WEEKLY_MINIMUM, type WeeklyPeriod } from "@/lib/weekly";

export type MemberCompliance = {
  userHash: string;
  name: string;
  pictureUrl?: string | null;
  count: number;
  eligible: boolean;
  status: "safe" | "pending" | "exempt";
  eligibleFrom: Date;
};

export type ComplianceSnapshot = {
  scopeHash: string;
  scopeName: string;
  period: WeeklyPeriod;
  enforced: boolean;
  weeklyMinimum: number;
  complianceEnabled: boolean;
  punishmentEnabled: boolean;
  registryComplete: boolean;
  reportedMemberCount: number | null;
  members: MemberCompliance[];
  lastDataAt: Date | null;
};

export async function getCompliance(scopeHash: string, period: WeeklyPeriod): Promise<ComplianceSnapshot | null> {
  const sql = db();
  let scopes: Array<Record<string, unknown>>;
  try {
    scopes = await sql`
      SELECT display_name,first_enforcement_period_start,registry_complete,member_count_reported,
        weekly_minimum,compliance_enabled,punishment_enabled
      FROM scopes WHERE scope_hash=${scopeHash}`;
  } catch {
    scopes = await sql`
      SELECT display_name,first_enforcement_period_start,registry_complete,member_count_reported,
        weekly_minimum
      FROM scopes WHERE scope_hash=${scopeHash}`;
  }
  if (!scopes.length) return null;
  const scope = scopes[0];
  const weeklyMinimum = Math.max(1, Number(scope.weekly_minimum ?? WEEKLY_MINIMUM));
  const complianceEnabled = scope.compliance_enabled !== false;
  const punishmentEnabled = scope.punishment_enabled !== false;

  const rows = await sql`
    SELECT p.user_hash,p.display_name,p.picture_url,mm.eligible_from,COALESCE(count(m.message_id),0)::int count
    FROM member_memberships mm
    JOIN participants p ON p.scope_hash=mm.scope_hash AND p.user_hash=mm.user_hash
    LEFT JOIN message_events m ON m.scope_hash=mm.scope_hash AND m.user_hash=mm.user_hash
      AND NOT m.is_unsent AND m.occurred_at>=${period.start.toISOString()} AND m.occurred_at<${period.endExclusive.toISOString()}
    WHERE mm.scope_hash=${scopeHash}
      AND mm.active_from<${period.endExclusive.toISOString()}
      AND (mm.active_until IS NULL OR mm.active_until>=${period.endExclusive.toISOString()})
    GROUP BY p.user_hash,p.display_name,p.picture_url,mm.eligible_from
    ORDER BY count DESC,p.display_name ASC`;
  const enforced = complianceEnabled && isEnforcedPeriod(period, scope.first_enforcement_period_start as string | null);
  const members = rows.map((row) => {
    const count = Number(row.count);
    const eligibleFrom = new Date(String(row.eligible_from));
    const eligible = enforced && eligibleFrom.getTime() <= period.start.getTime();
    return {
      userHash: String(row.user_hash),
      name: String(row.display_name),
      pictureUrl: row.picture_url ? String(row.picture_url) : null,
      count,
      eligible,
      status: complianceStatus(count, eligible, weeklyMinimum),
      eligibleFrom,
    };
  });
  const latest = await sql`
    SELECT max(occurred_at) last_data_at FROM message_events
    WHERE scope_hash=${scopeHash} AND occurred_at<${period.endExclusive.toISOString()}`;
  return {
    scopeHash,
    scopeName: String(scope.display_name),
    period,
    enforced,
    weeklyMinimum,
    complianceEnabled,
    punishmentEnabled,
    registryComplete: Boolean(scope.registry_complete),
    reportedMemberCount: scope.member_count_reported == null ? null : Number(scope.member_count_reported),
    members,
    lastDataAt: latest[0]?.last_data_at ? new Date(String(latest[0].last_data_at)) : null,
  };
}

export function complianceTotals(snapshot: ComplianceSnapshot) {
  const min = snapshot.weeklyMinimum ?? WEEKLY_MINIMUM;
  if (snapshot.complianceEnabled === false) {
    return { checked: 0, safe: [], pending: [], exempt: snapshot.members };
  }
  const eligible = snapshot.members.filter((member) => member.eligible);
  return {
    checked: eligible.length,
    safe: eligible.filter((member) => member.count >= min),
    pending: eligible.filter((member) => member.count < min),
    exempt: snapshot.members.filter((member) => !member.eligible),
  };
}
