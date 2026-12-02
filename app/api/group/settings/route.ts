import { resolveRequestAccess } from "@/lib/access-token";
import { hasDatabase } from "@/lib/db";
import { getGroupSettings, updateGroupSettings, type GroupSettings } from "@/lib/group-settings";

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

export async function GET(request: Request) {
  const access = authFromRequest(request);
  if (!access.ok || !access.scopeHash) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const settings = await getGroupSettings(access.scopeHash);
  return Response.json({ ok: true, settings });
}

export async function PATCH(request: Request) {
  const access = authFromRequest(request);
  if (!access.ok || !access.scopeHash) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  let body: Partial<GroupSettings>;
  try {
    body = (await request.json()) as Partial<GroupSettings>;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const settings = await updateGroupSettings(access.scopeHash, body);
  return Response.json({ ok: true, settings });
}
