import assert from "node:assert/strict";
import test from "node:test";
import { createDatabaseClient, isDatabaseTimeout } from "../lib/db.ts";

test("Neon HTTP fetch dibatalkan saat deadline database tercapai", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (_input, init) => new Promise((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      reject(new Error("fetch database tidak menerima AbortSignal"));
      return;
    }
    const rejectOnAbort = () => reject(signal.reason);
    if (signal.aborted) rejectOnAbort();
    else signal.addEventListener("abort", rejectOnAbort, { once:true });
  });

  try {
    const sql = createDatabaseClient("postgresql://user:password@example.com/database", 25);
    const startedAt = performance.now();
    await assert.rejects(sql`SELECT 1`, isDatabaseTimeout);
    assert.ok(performance.now() - startedAt < 500, "query harus gagal sebelum platform timeout");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
