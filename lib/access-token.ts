import { createHmac, timingSafeEqual } from "node:crypto";

export const DASHBOARD_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1_000;

function tokenSecret() {
  return process.env.APP_HASH_SECRET?.trim() || "dev-local-hash-secret";
}

function adminKey() {
  // shortcut: hardcoded fallback per user request; override with ADMIN_ACCESS_KEY in Vercel env for stronger secrecy.
  return process.env.ADMIN_ACCESS_KEY?.trim() || "135220431";
}

function safeEqual(a: string, b: string) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function signPayload(payload: string) {
  return createHmac("sha256", tokenSecret())
    .update(payload)
    .digest("base64url")
    .slice(0, 24);
}

export function signDashboardToken(
  scopeHash: string,
  now = Date.now(),
  ttlMs = DASHBOARD_TOKEN_TTL_MS,
) {
  const exp = Math.floor((now + ttlMs) / 1_000);
  const payload = `${scopeHash}.${exp}`;
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export type TokenVerification =
  | { ok: true; scopeHash: string; exp: number }
  | { ok: false; reason: "missing" | "invalid" | "expired" };

export function verifyDashboardToken(
  token: string | undefined | null,
  now = Date.now(),
): TokenVerification {
  const raw = token?.trim();
  if (!raw) return { ok: false, reason: "missing" };

  const parts = raw.split(".");
  if (parts.length !== 3) return { ok: false, reason: "invalid" };
  const [scopeHash, expStr, sig] = parts;
  if (!scopeHash || !/^\d+$/.test(expStr) || !sig) {
    return { ok: false, reason: "invalid" };
  }

  const expected = signPayload(`${scopeHash}.${expStr}`);
  if (!safeEqual(sig, expected)) {
    return { ok: false, reason: "invalid" };
  }

  const exp = Number(expStr);
  if (exp * 1_000 <= now) {
    return { ok: false, reason: "expired" };
  }

  return { ok: true, scopeHash, exp };
}

export function isValidAdminKey(input: string | undefined | null) {
  const candidate = input?.trim();
  if (!candidate) return false;
  return safeEqual(candidate, adminKey());
}

export type ResolvedAccess =
  | { ok: true; isAdmin: boolean; scopeHash?: string; accessToken?: string; adminKey?: string }
  | { ok: false; reason: "missing" | "invalid" | "expired" };

export function resolveRequestAccess({
  token,
  admin,
  scope,
  dbEnabled,
}: {
  token?: string | null;
  admin?: string | null;
  scope?: string | null;
  dbEnabled: boolean;
}): ResolvedAccess {
  if (!dbEnabled) {
    return { ok: true, isAdmin: isValidAdminKey(admin), scopeHash: scope?.trim() || "demo" };
  }
  if (isValidAdminKey(admin)) {
    return {
      ok: true,
      isAdmin: true,
      scopeHash: scope?.trim() || undefined,
      adminKey: admin?.trim() || undefined,
    };
  }
  const verified = verifyDashboardToken(token);
  if (!verified.ok) return verified;
  return {
    ok: true,
    isAdmin: false,
    scopeHash: verified.scopeHash,
    accessToken: token?.trim() || undefined,
  };
}
