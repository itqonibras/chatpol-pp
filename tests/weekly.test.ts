import assert from "node:assert/strict";
import test from "node:test";
import { complianceStatus, isEnforcedPeriod, nextFullPeriodStart, previousWeeklyPeriod, weeklyPeriodAt } from "../lib/weekly.ts";

test("Minggu 23:59:59 WIB masih masuk minggu lama",()=>{
  const period=weeklyPeriodAt(new Date("2026-08-23T16:59:59.999Z"));
  assert.equal(period.key,"2026-08-17");
  assert.equal(period.endExclusive.toISOString(),"2026-08-23T17:00:00.000Z");
});

test("Senin 00:00:00 WIB masuk minggu baru",()=>{
  const period=weeklyPeriodAt(new Date("2026-08-23T17:00:00.000Z"));
  assert.equal(period.key,"2026-08-24");
  assert.equal(period.start.toISOString(),"2026-08-23T17:00:00.000Z");
});

test("bot mulai tengah minggu membuat periode pertama partial",()=>{
  const observed=new Date("2026-08-20T13:00:00.000Z");
  const partial=weeklyPeriodAt(observed);
  const enforcement=nextFullPeriodStart(observed);
  assert.equal(enforcement.toISOString(),"2026-08-23T17:00:00.000Z");
  assert.equal(isEnforcedPeriod(partial,enforcement),false);
  assert.equal(isEnforcedPeriod(weeklyPeriodAt(enforcement),enforcement),true);
});

test("anggota join Jumat eligible Senin berikutnya",()=>{
  assert.equal(nextFullPeriodStart(new Date("2026-08-28T05:00:00.000Z")).toISOString(),"2026-08-30T17:00:00.000Z");
});

test("0 dan 9 belum memenuhi, tepat 10 aman, exempt tetap exempt",()=>{
  assert.equal(complianceStatus(0,true),"pending");
  assert.equal(complianceStatus(9,true),"pending");
  assert.equal(complianceStatus(10,true),"safe");
  assert.equal(complianceStatus(284,true),"safe");
  assert.equal(complianceStatus(0,false),"exempt");
});

test("report Senin menilai minggu yang baru selesai",()=>{
  assert.equal(previousWeeklyPeriod(new Date("2026-08-30T17:00:00.000Z")).key,"2026-08-24");
});
