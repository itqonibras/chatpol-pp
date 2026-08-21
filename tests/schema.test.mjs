import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const initial=await readFile(new URL("../database/001_initial.sql",import.meta.url),"utf8");
const compliance=await readFile(new URL("../lib/compliance.ts",import.meta.url),"utf8");
const webhook=await readFile(new URL("../app/api/line/webhook/route.ts",import.meta.url),"utf8");

test("duplicate webhook ditahan oleh primary key message_id",()=>{
  assert.match(initial,/message_id text PRIMARY KEY/i);
  assert.match(webhook,/ON CONFLICT\(message_id\) DO NOTHING/i);
});

test("duplicate weekly report ditahan per scope dan period start",()=>{
  assert.match(initial,/PRIMARY KEY\s*\(scope_hash,period_start\)/i);
});

test("eligible member memakai LEFT JOIN sehingga nol bubble tetap muncul",()=>{
  assert.match(compliance,/LEFT JOIN message_events/i);
  assert.match(compliance,/COALESCE\(count\(m\.message_id\),0\)/i);
});

test("schema message event tidak memiliki kolom konten",()=>{
  const table=initial.match(/CREATE TABLE IF NOT EXISTS message_events \(([\s\S]*?)\);/i)?.[1]??"";
  assert.doesNotMatch(table,/message_(text|content)|body|payload/i);
});

test("command tidak diproses ulang untuk message webhook duplikat",()=>{
  assert.match(webhook,/if \(!inserted\) \{[\s\S]*?duplicate message skipped[\s\S]*?return;[\s\S]*?processCommand/);
  assert.match(webhook,/ON CONFLICT\(event_id\) DO NOTHING[\s\S]*?first_delivery/);
  assert.match(webhook,/return countBubble[\s\S]*?first_delivery === true/);
});
