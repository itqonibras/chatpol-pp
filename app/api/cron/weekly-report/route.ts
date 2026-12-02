import { getCompliance } from "@/lib/compliance";
import { db } from "@/lib/db";
import { lineRetryUuid, weeklyReportIdentity } from "@/lib/idempotency";
import { pushMessages } from "@/lib/line";
import { weeklyReportFlexMessage } from "@/lib/messages";
import { syncViolationsForPeriod } from "@/lib/violations";
import { previousWeeklyPeriod } from "@/lib/weekly";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ok:false},{status:401});
  }

  const period = previousWeeklyPeriod(new Date());
  const sql = db();
  const scopes = await sql`
    SELECT scope_hash,raw_scope_id FROM scopes
    WHERE kind='group' AND is_active AND raw_scope_id IS NOT NULL
      AND COALESCE(weekly_report_enabled, true)
      AND first_enforcement_period_start<=${period.start.toISOString()}`;
  let sent = 0, skipped = 0, failed = 0;

  for (const scope of scopes) {
    const scopeHash = String(scope.scope_hash);
    const retryKey = await lineRetryUuid(weeklyReportIdentity(scopeHash,period));
    const claimed = await sql`
      INSERT INTO weekly_reports(scope_hash,period_start,period_end,retry_key,status,attempt_count)
      VALUES(${scopeHash},${period.start.toISOString()},${period.endExclusive.toISOString()},${retryKey},'sending',0)
      ON CONFLICT(scope_hash,period_start) DO NOTHING RETURNING scope_hash`;
    if (!claimed.length) { skipped++; continue; }
    const snapshot = await getCompliance(scopeHash,period);
    if (!snapshot) { skipped++; continue; }
    if (!snapshot.enforced && snapshot.complianceEnabled) { skipped++; continue; }
    await syncViolationsForPeriod(snapshot).catch(() => {});
    try {
      let lastError: unknown;
      for (let attempt=1;attempt<=3;attempt++) {
        await sql`UPDATE weekly_reports SET attempt_count=${attempt},updated_at=now() WHERE scope_hash=${scopeHash} AND period_start=${period.start.toISOString()}`;
        try { await pushMessages(String(scope.raw_scope_id),[weeklyReportFlexMessage(snapshot)],retryKey); lastError=null; break; }
        catch (error) { lastError=error; }
      }
      if (lastError) throw lastError;
      await sql`UPDATE weekly_reports SET status='sent',sent_at=now(),updated_at=now() WHERE scope_hash=${scopeHash} AND period_start=${period.start.toISOString()}`;
      sent++;
    } catch (error) {
      const code = error instanceof Error ? error.message.slice(0,120) : "unknown";
      await sql`UPDATE weekly_reports SET status='failed',last_error_code=${code},updated_at=now() WHERE scope_hash=${scopeHash} AND period_start=${period.start.toISOString()}`;
      failed++;
    }
  }
  return Response.json({ok:failed===0,period:period.key,sent,skipped,failed},{status:failed ? 503 : 200});
}
