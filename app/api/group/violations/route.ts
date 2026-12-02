import { resolveRequestAccess } from "@/lib/access-token";
import { hasDatabase } from "@/lib/db";
import { assignPunishment, getViolationRecords, setPunishmentStatus } from "@/lib/violations";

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
  let body: { periodStart?: string; userHash?: string; punishmentText?: string };
  try {
    body = (await request.json()) as { periodStart?: string; userHash?: string; punishmentText?: string };
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.periodStart || !body.userHash || !body.punishmentText?.trim()) {
    return Response.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  await assignPunishment(access.scopeHash, body.periodStart, body.userHash, body.punishmentText);
  const records = await getViolationRecords(access.scopeHash);
  return Response.json({ ok: true, records });
}

export async function PATCH(request: Request) {
  const access = authFromRequest(request);
  if (!access.ok || !access.scopeHash) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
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
