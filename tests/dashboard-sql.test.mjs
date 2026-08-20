import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const stats=await readFile(new URL("../lib/stats.ts",import.meta.url),"utf8");

test("dashboard daily activity memakai alias PostgreSQL yang valid",()=>{
  assert.doesNotMatch(stats,/::int\s+day\b/i);
  assert.match(stats,/::int\s+AS\s+iso_day\b/i);
  assert.match(stats,/count\(\*\)::int\s+AS\s+bubble_count\b/i);
  assert.match(stats,/GROUP BY 1 ORDER BY 1/i);
});
