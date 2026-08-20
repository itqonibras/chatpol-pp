import { neon, NeonDbError } from "@neondatabase/serverless";

export const DATABASE_TIMEOUT_MS = 5_000;

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL);
}

export function createDatabaseClient(url: string, timeoutMs = DATABASE_TIMEOUT_MS) {
  return neon(url, {
    // Neon uses HTTP fetch in this project. Without a signal, a stalled fetch can
    // keep a webhook request pending until the platform terminates the function.
    fetchOptions: { signal: AbortSignal.timeout(timeoutMs) },
  });
}

export function db(timeoutMs = DATABASE_TIMEOUT_MS) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diatur");
  return createDatabaseClient(url, timeoutMs);
}

export function isDatabaseTimeout(error: unknown) {
  if (!(error instanceof NeonDbError)) return false;
  const source = error.sourceError;
  return source instanceof Error && (source.name === "TimeoutError" || source.name === "AbortError");
}
