import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import type { ComplianceSnapshot, MemberCompliance } from "../lib/compliance.ts";
import {
  chatpolMessage, helpMessage, personalMessage, privacyMessage, rankMessage, weeklyReportMessage,
} from "../lib/messages.ts";
import { weeklyPeriodAt } from "../lib/weekly.ts";

const period=weeklyPeriodAt(new Date("2026-08-20T00:00:00Z"));
const members: MemberCompliance[]=[
  {userHash:"n",name:"nibras",count:18,eligible:true,status:"safe",eligibleFrom:period.start},
  {userHash:"r",name:"rafli",count:13,eligible:true,status:"safe",eligibleFrom:period.start},
  {userHash:"u",name:"fauzan",count:7,eligible:true,status:"pending",eligibleFrom:period.start},
  {userHash:"f",name:"faiz",count:2,eligible:true,status:"pending",eligibleFrom:period.start},
];

function snapshot(overrides: Partial<ComplianceSnapshot>={}): ComplianceSnapshot {
  return {
    scopeHash:"scope",scopeName:"Grup",period,enforced:true,registryComplete:true,
    reportedMemberCount:members.length,members,lastDataAt:new Date("2026-08-20T08:00:00Z"),...overrides,
  };
}

const originalUrl=process.env.NEXT_PUBLIC_APP_URL;
test.afterEach(()=>{
  if (originalUrl===undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL=originalUrl;
});

test("!chatpol normal memakai format compliance dan dashboard dari env",()=>{
  process.env.NEXT_PUBLIC_APP_URL=" https://chatpol-pp.vercel.app/ ";
  const output=chatpolMessage(snapshot(),new Date("2026-08-20T00:00:00Z"));
  assert.match(output,/^\[🚨 CHATPOL PP\]\nOperasi Ketertiban Grup/);
  assert.match(output,/🟢 AMAN — 2 warga/);
  assert.match(output,/⚠️ BELUM MEMENUHI — 2 warga/);
  assert.match(output,/fauzan — 7 · kurang 3/);
  assert.match(output,/https:\/\/chatpol-pp\.vercel\.app$/);
  assert.doesNotMatch(output,/EXEMPT/);
});

test("!chatpol observation tidak menyebut pelanggar",()=>{
  const observed=members.map((member)=>({...member,eligible:false,status:"exempt" as const,eligibleFrom:period.endExclusive}));
  const output=chatpolMessage(snapshot({enforced:false,members:observed}));
  assert.match(output,/🟡 PERIODE OBSERVASI/);
  assert.match(output,/Mulai penindakan:/);
  assert.doesNotMatch(output,/PELANGGAR/);
  assert.doesNotMatch(output,/BELUM MEMENUHI/);
});

test("!saya membedakan belum memenuhi, aman, dan observasi",()=>{
  const pending=personalMessage(snapshot(),"u");
  assert.match(pending,/^\[🚨 CHATPOL PP\]\nPemeriksaan Warga/);
  assert.match(pending,/7 \/ 10 bubble[\s\S]*BELUM MEMENUHI[\s\S]*Kurang 3 bubble/);
  const safe=personalMessage(snapshot(),"n");
  assert.match(safe,/18 \/ 10 bubble[\s\S]*🟢 AMAN[\s\S]*Surplus: \+8 bubble/);
  const observedMember={...members[2],eligible:false,status:"exempt" as const,eligibleFrom:period.endExclusive};
  const observed=personalMessage(snapshot({members:[observedMember]}),"u");
  assert.match(observed,/🟡 OBSERVASI[\s\S]*Mulai berlaku:/);
  assert.doesNotMatch(observed,/https?:\/\//);
});

test("!rank memakai medal, total, dan tanpa dashboard",()=>{
  const output=rankMessage(snapshot());
  assert.match(output,/^\[🚨 CHATPOL PP\]\nRanking Mingguan/);
  assert.match(output,/🥇 nibras — 18/);
  assert.match(output,/4\. faiz — 2/);
  assert.match(output,/Total grup: 40 bubble/);
  assert.doesNotMatch(output,/https?:\/\//);
});

test("!privacy dan !help konsisten serta tanpa dashboard",()=>{
  const privacy=privacyMessage();
  assert.match(privacy,/^\[🚨 CHATPOL PP\]\nPrivasi/);
  assert.match(privacy,/Yang tidak disimpan:[\s\S]*• isi teks/);
  assert.doesNotMatch(privacy,/https?:\/\//);
  const help=helpMessage();
  assert.match(help,/^\[🚨 CHATPOL PP\]\nDaftar Perintah/);
  for (const command of ["!chatpol","!saya","!rank","!privacy","!help"]) assert.match(help,new RegExp(command.replace("!","\\!")));
  assert.doesNotMatch(help,/!bubble/);
  assert.doesNotMatch(help,/https?:\/\//);
});

test("weekly report dengan pelanggar memiliki putusan dan dashboard",()=>{
  process.env.NEXT_PUBLIC_APP_URL="https://chatpol-pp.vercel.app/";
  const output=weeklyReportMessage(snapshot());
  assert.match(output,/^\[🚨 CHATPOL PP\]\nHASIL OPERASI MINGGUAN/);
  assert.match(output,/🔴 DAFTAR PELANGGAR/);
  assert.match(output,/📜 PUTUSAN/);
  assert.match(output,/https:\/\/chatpol-pp\.vercel\.app$/);
});

test("weekly report tanpa pelanggar tidak membuat daftar atau putusan palsu",()=>{
  const safeMembers=members.slice(0,2);
  const output=weeklyReportMessage(snapshot({members:safeMembers,reportedMemberCount:2}));
  assert.match(output,/🟢 Seluruh warga memenuhi kewajiban minggu ini\./);
  assert.doesNotMatch(output,/DAFTAR PELANGGAR/);
  assert.doesNotMatch(output,/PUTUSAN/);
});

test("dashboard section dihilangkan jika env tidak tersedia dan parser memuat !help",async()=>{
  delete process.env.NEXT_PUBLIC_APP_URL;
  assert.doesNotMatch(chatpolMessage(snapshot()),/📊 Dashboard lengkap/);
  assert.doesNotMatch(weeklyReportMessage(snapshot()),/📊 Lihat laporan lengkap/);
  const route=await readFile(new URL("../app/api/line/webhook/route.ts",import.meta.url),"utf8");
  assert.match(route,/command === "!help"/);
  assert.match(route,/helpMessage\(\)/);
});
