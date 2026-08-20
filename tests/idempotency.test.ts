import assert from "node:assert/strict";
import test from "node:test";
import { lineRetryUuid, messageEventKey, weeklyReportIdentity } from "../lib/idempotency.ts";
import { weeklyPeriodAt } from "../lib/weekly.ts";

test("duplicate webhook memakai key message yang sama",()=>{
  assert.equal(messageEventKey("line-message-123"),messageEventKey("line-message-123"));
});

test("duplicate scheduled invocation memakai identity dan retry UUID yang sama",async()=>{
  const period=weeklyPeriodAt(new Date("2026-08-25T00:00:00Z"));
  const first=weeklyReportIdentity("group-hash",period);
  const second=weeklyReportIdentity("group-hash",period);
  assert.equal(first,second);
  assert.equal(await lineRetryUuid(first),await lineRetryUuid(second));
});
