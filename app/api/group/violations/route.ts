import { after } from "next/server";
import { resolveRequestAccess } from "@/lib/access-token";
import { db, hasDatabase } from "@/lib/db";
import { lineRetryUuid } from "@/lib/idempotency";
import { pushMessages, pushText } from "@/lib/line";
import { punishmentProcessingMessage, punishmentVerdictFlexMessage } from "@/lib/messages";
import {
  executeWeeklyPunishmentSpin,
  getViolationRecords,
  resetPeriodPunishments,
  setPunishmentStatus,
} from "@/lib/violations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authFromRequest(request: Request) {
  const { searchParams } = new URL(request.url);
  return resolveRequestAccess({
    token: searchParams.get("t"),
    admin: searchParams.get("admin"),
    scope: searchParams.get("scope"),
    dbEnabled: hasDatabase(),
  });
}

export async function POST(request: Request) {
  const access = authFromRequest(request);
  if (!access.ok || !access.scopeHash) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  let body: { periodStart?: string };
  try {
    body = (await request.json()) as { periodStart?: string };
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.periodStart) {
    return Response.json({ ok: false, error: "missing_period" }, { status: 400 });
  }

  const scopeHash = access.scopeHash;
  const outcome = await executeWeeklyPunishmentSpin(scopeHash, body.periodStart);
  if (!outcome.ok) {
    const status = outcome.reason === "already_spun" ? 409 : 400;
    return Response.json({ ok: false, reason: outcome.reason }, { status });
  }

  // Notify LINE group in background (processing first, then verdict card) without blocking or failing web response
  if (hasDatabase()) {
    try {
      const sql = db();
      const scopes = await sql`SELECT raw_scope_id FROM scopes WHERE scope_hash=${scopeHash} AND raw_scope_id IS NOT NULL LIMIT 1`;
      const rawScopeId = scopes[0]?.raw_scope_id ? String(scopes[0].raw_scope_id) : null;
      if (rawScopeId) {
        const startRetryKey = await lineRetryUuid(`spin-start:${scopeHash}:${outcome.periodStart}:${outcome.spinToken}`);
        const verdictRetryKey = await lineRetryUuid(`spin-verdict:${scopeHash}:${outcome.periodStart}:${outcome.spinToken}`);
        after(async () => {
          await pushText(rawScopeId, punishmentProcessingMessage("Seseorang lewat dashboard"), startRetryKey).catch(() => {});
          await new Promise((resolve) => setTimeout(resolve, 2_500));
          await pushMessages(
            rawScopeId,
            [punishmentVerdictFlexMessage(scopeHash, outcome.periodLabel, outcome.results, outcome.periodStart)],
            verdictRetryKey,
          ).catch(() => {});
        });
      }
    } catch {
      // Verdict is already committed in DB; never fail the web response on notification error.
    }
  }

  const records = await getViolationRecords(scopeHash);
  return Response.json(
    { ok: true, results: outcome.results, periodLabel: outcome.periodLabel, records },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  const access = authFromRequest(request);
  if (!access.ok || !access.scopeHash || !access.isAdmin) {
    return Response.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  let body: { periodStart?: string; userHash?: string; status?: "pending" | "done" };
  try {
    body = (await request.json()) as { periodStart?: string; userHash?: string; status?: "pending" | "done" };
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.periodStart || !body.userHash || (body.status !== "pending" && body.status !== "done")) {
    return Response.json({ ok: false, error: "invalid_fields" }, { status: 400 });
  }
  await setPunishmentStatus(access.scopeHash, body.periodStart, body.userHash, body.status);
  const records = await getViolationRecords(access.scopeHash);
  return Response.json({ ok: true, records });
}

export async function DELETE(request: Request) {
  const access = authFromRequest(request);
  if (!access.ok || !access.scopeHash || !access.isAdmin) {
    return Response.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  let body: { periodStart?: string };
  try {
    body = (await request.json()) as { periodStart?: string };
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.periodStart) {
    return Response.json({ ok: false, error: "missing_period" }, { status: 400 });
  }
  const resetCount = await resetPeriodPunishments(access.scopeHash, body.periodStart);
  const records = await getViolationRecords(access.scopeHash);
  return Response.json(
    { ok: true, resetCount, records },
    { headers: { "Cache-Control": "no-store" } },
  );
}
