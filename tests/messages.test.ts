import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { isValidAdminKey, signDashboardToken, verifyDashboardToken } from "../lib/access-token.ts";
import type { ComplianceSnapshot, MemberCompliance } from "../lib/compliance.ts";
import { DEFAULT_GROUP_SETTINGS } from "../lib/group-settings.ts";
import {
  activePunishmentsFlexMessage, chatpolFlexMessage, chatpolMessage, helpFlexMessage, helpMessage, personalFlexMessage, personalMessage, punishmentProcessingMessage, punishmentVerdictFlexMessage, rankFlexMessage, rankMessage, reminderFlexMessage, repeatViolatorsFlexMessage, selectPunishmentToClaimFlexMessage, settingsFlexMessage, unknownCommandMessage, verifyPunishmentFlexMessage, weeklyReportFlexMessage, weeklyReportMessage,
} from "../lib/messages.ts";
import { DEMO_REPEAT_VIOLATORS, DEMO_VIOLATION_RECORDS } from "../lib/violations.ts";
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
    scopeHash:"scope",scopeName:"Grup",period,enforced:true,weeklyMinimum:10,complianceEnabled:true,punishmentEnabled:true,registryComplete:true,
    reportedMemberCount:members.length,members,lastDataAt:new Date("2026-08-20T08:00:00Z"),...overrides,
  };
}

const originalUrl=process.env.NEXT_PUBLIC_APP_URL;
test.afterEach(()=>{
  if (originalUrl===undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL=originalUrl;
});

test("!chatpol normal memakai format ringkas dan dashboard dari env",()=>{
  process.env.NEXT_PUBLIC_APP_URL=" https://chatpol-pp.vercel.app/ ";
  const output=chatpolMessage(snapshot(),new Date("2026-08-20T00:00:00Z"));
  assert.match(output,/^\[🚨 CHATPOL PP\]\n17-23 Agu 2026/);
  assert.match(output,/Aman:\n1\. nibras \(18\)\n2\. rafli \(13\)/);
  assert.match(output,/Belum aman:\nfauzan \(7\/10\)\nfaiz \(2\/10\)/);
  assert.match(output,/Teraktif:\nnibras \(18\)\nTersepi:\nfaiz \(2\)/);
  assert.match(output,/Detail:\nhttps:\/\/chatpol-pp\.vercel\.app\nUpdate:\n20 Agu 15[.:]00 WIB/);
  assert.doesNotMatch(output,/Catatan:/);
});

test("!chatpol observation dan registry tidak lengkap menampilkan catatan",()=>{
  const observed=members.map((member)=>({...member,eligible:false,status:"exempt" as const,eligibleFrom:period.endExclusive}));
  const output=chatpolMessage(snapshot({enforced:false,registryComplete:false,reportedMemberCount:10,members:observed}));
  assert.match(output,/Catatan:\n- Masih masa observasi \(mulai di tengah minggu\), belum ada penindakan\.\n- Baru 4 dari 10 anggota terdata di grup\./);
});

test("!saya membedakan belum ditemukan, belum aman, dan aman",()=>{
  const missing=personalMessage(snapshot(),"missing");
  assert.match(missing,/^\[🚨 CHATPOL PP\]\n\nData anggota belum ditemukan\.\nKirim satu bubble lalu coba lagi\.$/);
  const pending=personalMessage(snapshot(),"u");
  assert.match(pending,/^\[🚨 CHATPOL PP\]\n\nNama:\nfauzan \(7\/10\)\nStatus:\nBelum aman\.$/);
  const safe=personalMessage(snapshot(),"n");
  assert.match(safe,/^\[🚨 CHATPOL PP\]\n\nNama:\nnibras \(18\/10\)\nStatus:\nAman\.$/);
  assert.doesNotMatch(safe,/https?:\/\//);
});

test("!rank memakai format bernomor, update, dan tanpa dashboard",()=>{
  const output=rankMessage(snapshot());
  assert.match(output,/^\[🚨 CHATPOL PP Ranking\]\n17-23 Agu 2026/);
  assert.match(output,/1\. nibras: 18\n2\. rafli: 13\n3\. fauzan: 7\n4\. faiz: 2/);
  assert.match(output,/\nUpdate:\n20 Agu 15[.:]00 WIB$/);
  assert.doesNotMatch(output,/https?:\/\//);
});

test("!help konsisten tanpa !privacy dan tanpa dashboard",async()=>{
  const help=helpMessage();
  assert.match(help,/^\[🚨 CHATPOL PP Help\]\n\n!chatpol:\n/);
  for (const command of ["!chatpol:","!saya:","!rank:","!help:"]) assert.match(help,new RegExp(command.replace("!","\\!")));
  assert.match(help,/Aturan:\nminimal 10 bubble\/minggu/);
  assert.doesNotMatch(help,/!privacy/);
  assert.doesNotMatch(help,/!bubble/);
  assert.doesNotMatch(help,/https?:\/\//);
  const route=await readFile(new URL("../app/api/line/webhook/route.ts",import.meta.url),"utf8");
  assert.doesNotMatch(route,/!privacy/);
});

test("weekly report dengan pelanggar memiliki paling aktif, pelanggar, dan detail",()=>{
  process.env.NEXT_PUBLIC_APP_URL="https://chatpol-pp.vercel.app/";
  const output=weeklyReportMessage(snapshot());
  assert.match(output,/^\[🚨 CHATPOL PP Report\]\n17-23 Agu 2026/);
  assert.match(output,/Paling Aktif:\nnibras \(18\/10\)/);
  assert.match(output,/Pelanggar:\n1\. fauzan \(7\/10\)\n2\. faiz \(2\/10\)/);
  assert.match(output,/Detail: https:\/\/chatpol-pp\.vercel\.app$/);
});

test("weekly report tanpa pelanggar tidak membuat pelanggar palsu",()=>{
  const safeMembers=members.slice(0,2);
  const output=weeklyReportMessage(snapshot({members:safeMembers,reportedMemberCount:2}));
  assert.match(output,/Pelanggar:\nTidak ada \(semua aman\)\./);
  assert.doesNotMatch(output,/Catatan:/);
});

test("dashboard section dihilangkan jika env tidak tersedia dan parser memuat !help",async()=>{
  delete process.env.NEXT_PUBLIC_APP_URL;
  assert.doesNotMatch(chatpolMessage(snapshot()),/Detail:/);
  assert.doesNotMatch(weeklyReportMessage(snapshot()),/Detail:/);
  const route=await readFile(new URL("../app/api/line/webhook/route.ts",import.meta.url),"utf8");
  assert.match(route,/command === "!help"/);
  assert.match(route,/helpFlexMessage\(\)/);
  assert.match(route,/command === "!dev-cron"/);
});

test("weeklyReportFlexMessage menyertakan gambar podium dan tombol detail dalam 1 body tanpa seam",()=>{
  process.env.NEXT_PUBLIC_APP_URL="https://chatpol-pp.vercel.app/";
  const flex=weeklyReportFlexMessage(snapshot());
  assert.equal(flex.type,"flex");
  if (flex.type==="flex") {
    assert.equal(flex.contents.hero,undefined);
    assert.equal(flex.contents.footer,undefined);
    const body=flex.contents.body as { contents?: Array<{ type?: string; url?: string }> };
    const image=body.contents?.find((item)=>item.type==="image");
    assert.match(image?.url ?? "",/^https:\/\/chatpol-pp\.vercel\.app\/api\/og\/podium\?scope=scope&week=2026-08-17$/);
  }
});

test("flex message !dev-chatpol, !dev-saya, !dev-rank, dan !dev-help valid",()=>{
  process.env.NEXT_PUBLIC_APP_URL="https://chatpol-pp.vercel.app/";
  assert.equal(chatpolFlexMessage(snapshot()).type,"flex");
  assert.equal(personalFlexMessage(snapshot(),"n").type,"flex");
  const badged=personalFlexMessage(snapshot(),"n",{key:"kalong",title:"Kalong",accentColor:"#E0B45A",pedestalBg:"#2c1622",reason:"42% pesanmu dikirim jam 00.00-05.00 WIB."},"123",null,4);
  assert.equal(badged.type,"flex");
  if (badged.type==="flex") {
    const body=badged.contents.body as { contents?: Array<{ type?: string; url?: string }> };
    const image=body.contents?.find((item)=>item.type==="image");
    assert.match(image?.url ?? "",/^https:\/\/chatpol-pp\.vercel\.app\/api\/og\/badge\?.*key=kalong.*title=Kalong.*t=123$/);
    const json=JSON.stringify(badged.contents);
    assert.match(json,/42% pesanmu dikirim jam 00\.00-05\.00 WIB\./);
    assert.match(json,/#1\/4/);
    assert.match(json,/4 mgg/);
  }
  assert.equal(personalFlexMessage(snapshot(),"missing").type,"flex");
  assert.equal(rankFlexMessage(snapshot()).type,"flex");
  assert.equal(helpFlexMessage().type,"flex");
  assert.equal(repeatViolatorsFlexMessage("scope",DEMO_REPEAT_VIOLATORS).type,"flex");
  assert.equal(settingsFlexMessage("scope",DEFAULT_GROUP_SETTINGS).type,"flex");
  assert.equal(reminderFlexMessage(snapshot()).type,"flex");
  assert.equal(punishmentProcessingMessage("Nibras"),"Nibras memutar hukuman, sedang diacak.");
  assert.equal(punishmentVerdictFlexMessage("scope","17-23 Agu 2026",[{userHash:"u",name:"fauzan",punishmentText:"Traktir kopi"}],"2026-08-16T17:00:00.000Z").type,"flex");
  assert.equal(activePunishmentsFlexMessage("scope",DEMO_VIOLATION_RECORDS.filter((r)=>r.punishmentText && r.status==="pending")).type,"flex");
  assert.equal(verifyPunishmentFlexMessage("Raka","Traktir kopi","2026-08-16T17:00:00.000Z","raka","17-23 Agu 2026").type,"flex");
  assert.equal(selectPunishmentToClaimFlexMessage("Raka",DEMO_VIOLATION_RECORDS.filter((r)=>r.punishmentText)).type,"flex");
  assert.match(unknownCommandMessage(),/@Chatpol help/);
});

test("signed dashboard token terkunci per grup, menolak manipulasi/expired, dan admin key valid",()=>{
  const now=1_700_000_000_000;
  const tokenA=signDashboardToken("group-a",now,60_000);
  const tokenB=signDashboardToken("group-b",now,60_000);
  assert.deepEqual(verifyDashboardToken(tokenA,now+10_000),{ok:true,scopeHash:"group-a",exp:Math.floor((now+60_000)/1000)});
  assert.deepEqual(verifyDashboardToken(tokenB,now+10_000),{ok:true,scopeHash:"group-b",exp:Math.floor((now+60_000)/1000)});
  assert.equal(verifyDashboardToken(tokenA.replace("group-a","group-b"),now+10_000).ok,false);
  assert.deepEqual(verifyDashboardToken(tokenA,now+120_000),{ok:false,reason:"expired"});
  assert.equal(isValidAdminKey("135220431"),true);
  assert.equal(isValidAdminKey("wrong"),false);
});
