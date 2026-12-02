import { complianceTotals, getCompliance, type MemberCompliance } from "@/lib/compliance";
import { db, hasDatabase } from "@/lib/db";
import { backfillMissingPictures } from "@/lib/registry";
import {
  DEMO_REPEAT_VIOLATORS,
  getRepeatViolators,
  syncViolationsForPeriod,
  type RepeatViolator,
} from "@/lib/violations";
import { CHATPOL_TIME_ZONE, formatPeriod, previousWeeklyPeriod, remainingLabel, WEEKLY_MINIMUM, weeklyPeriodAt, type WeeklyPeriod } from "@/lib/weekly";

export type Leader = { rank:number;name:string;count:number;share:number;color:string };
export type PodiumMember = { rank:number;userHash:string;name:string;pictureUrl:string|null;count:number };
export type WeekOption = { key:string;label:string;isCurrent:boolean };
export type GroupOption = { scopeHash:string;name:string };
export type DayStat = { day:string;value:number;previous:number };
export type WeeklyTitle = { title:string;holder:string;detail:string };
export type DashboardStats = {
  isDemo:boolean; scopeHash:string; scopeName:string; range:string; lastWeekRange:string;
  selectedWeekKey:string; isCurrentWeek:boolean; availableWeeks:WeekOption[];
  availableGroups?:GroupOption[];
  total:number; change:number|null;
  leaders:Leader[]; lastWeekMembers:PodiumMember[]; week:DayStat[]; peak:{day:string;value:number}; lastEventLabel:string; redeliveryCount:number;
  members:MemberCompliance[]; safeCount:number; pendingCount:number; exemptCount:number; enforced:boolean;
  complianceEnabled:boolean; punishmentEnabled:boolean;
  repeatViolators:RepeatViolator[];
  weeklyTitles:WeeklyTitle[];
  registryComplete:boolean; reportedMemberCount:number|null; countdown:string; minimum:number;
};

const MAX_WEEK_OPTIONS = 12;
const colors=["mint","peach","blue","violet"];

const paddedDate = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: CHATPOL_TIME_ZONE,
});

function formatSelectorPeriod(period: WeeklyPeriod) {
  const startParts = paddedDate.formatToParts(period.start);
  const endParts = paddedDate.formatToParts(period.endInclusive);
  const get = (parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const startDay = get(startParts, "day");
  const startMonth = get(startParts, "month");
  const startYear = get(startParts, "year");
  const endDay = get(endParts, "day");
  const endMonth = get(endParts, "month");
  const endYear = get(endParts, "year");

  if (startMonth === endMonth && startYear === endYear) {
    return `${startDay}-${endDay} ${endMonth} ${endYear}`;
  }
  if (startYear === endYear) {
    return `${startDay} ${startMonth} - ${endDay} ${endMonth} ${endYear}`;
  }
  return `${startDay} ${startMonth} ${startYear} - ${endDay} ${endMonth} ${endYear}`;
}

const demoMembers: MemberCompliance[]=[
  {userHash:"1",name:"Nibras",pictureUrl:null,count:27,eligible:true,status:"safe",eligibleFrom:new Date(0)},
  {userHash:"2",name:"Kiki",pictureUrl:null,count:19,eligible:true,status:"safe",eligibleFrom:new Date(0)},
  {userHash:"3",name:"Rafli",pictureUrl:null,count:14,eligible:true,status:"safe",eligibleFrom:new Date(0)},
  {userHash:"4",name:"Fauzan",pictureUrl:null,count:11,eligible:true,status:"safe",eligibleFrom:new Date(0)},
  {userHash:"5",name:"Faiz",pictureUrl:null,count:8,eligible:true,status:"pending",eligibleFrom:new Date(0)},
  {userHash:"6",name:"Dimas",pictureUrl:null,count:6,eligible:true,status:"pending",eligibleFrom:new Date(0)},
  {userHash:"7",name:"Raka",pictureUrl:null,count:4,eligible:true,status:"pending",eligibleFrom:new Date(0)},
  {userHash:"8",name:"Bagas",pictureUrl:null,count:0,eligible:true,status:"pending",eligibleFrom:new Date(0)},
];
const demoLastWeekMembers: PodiumMember[]=demoMembers.map((m,index)=>({
  rank:index+1,userHash:m.userHash,name:m.name,pictureUrl:m.pictureUrl??null,count:m.count,
}));
const demoWeeks: WeekOption[]=[
  {key:"2026-08-24",label:"Minggu ini",isCurrent:true},
  {key:"2026-08-17",label:"17-23 Agu 2026",isCurrent:false},
  {key:"2026-08-10",label:"10-16 Agu 2026",isCurrent:false},
];
const demo: DashboardStats={
  isDemo:true,scopeHash:"demo",scopeName:"Grup Contoh",range:"24-30 Agu 2026",lastWeekRange:"17-23 Agu 2026",
  selectedWeekKey:"2026-08-24",isCurrentWeek:true,availableWeeks:demoWeeks,
  total:89,change:12,
  leaders:demoMembers.map((m,index)=>({rank:index+1,name:m.name,count:m.count,share:Math.round(m.count/27*100),color:colors[index%colors.length]})),
  lastWeekMembers:demoLastWeekMembers,
  week:[
    {day:"Sen",value:14,previous:11},
    {day:"Sel",value:18,previous:14},
    {day:"Rab",value:15,previous:12},
    {day:"Kam",value:11,previous:16},
    {day:"Jum",value:19,previous:13},
    {day:"Sab",value:7,previous:9},
    {day:"Min",value:5,previous:4},
  ],
  peak:{day:"Jumat",value:19},lastEventLabel:"Data demo",redeliveryCount:0,members:demoMembers,
  safeCount:4,pendingCount:4,exemptCount:0,enforced:true,complianceEnabled:true,punishmentEnabled:true,
  repeatViolators:DEMO_REPEAT_VIOLATORS,
  weeklyTitles:[
    {title:"Kalong",holder:"Nibras",detail:"9 pesan (00.00-05.00 WIB)"},
    {title:"Pejuang Deadline",holder:"Fauzan",detail:"Lolos target di hari Minggu"},
  ],
  registryComplete:true,reportedMemberCount:8,countdown:"2 hari 4 jam",minimum:WEEKLY_MINIMUM,
};

function freshnessLabel(value: unknown) {
  if (!value) return "Belum ada event";
  const minutes=Math.floor(Math.max(0,Date.now()-new Date(String(value)).getTime())/60_000);
  if (minutes<1) return "Baru saja diperbarui";
  if (minutes<60) return `Diperbarui ${minutes} mnt lalu`;
  const hours=Math.floor(minutes/60);
  return hours<24?`Diperbarui ${hours} jam lalu`:`Diperbarui ${Math.floor(hours/24)} hari lalu`;
}

function buildWeekPeriods(current: WeeklyPeriod, earliestAt: Date | null): WeeklyPeriod[] {
  const earliestStart = earliestAt ? weeklyPeriodAt(earliestAt).start.getTime() : current.start.getTime();
  const periods: WeeklyPeriod[] = [];
  let cursor = current;
  while (periods.length < MAX_WEEK_OPTIONS) {
    periods.push(cursor);
    if (cursor.start.getTime() <= earliestStart) break;
    cursor = previousWeeklyPeriod(cursor.start);
  }
  return periods;
}

export async function getDashboardStats(options?: {
  weekKey?: string;
  scopeHash?: string;
  includeGroupList?: boolean;
}): Promise<DashboardStats | null> {
  const weekKey = options?.weekKey;
  if (!hasDatabase()) {
    const matched = demoWeeks.find((w) => w.key === weekKey) ?? demoWeeks[0];
    return {
      ...demo,
      selectedWeekKey: matched.key,
      isCurrentWeek: matched.isCurrent,
      range: matched.isCurrent ? demo.range : matched.label,
      countdown: matched.isCurrent ? demo.countdown : "Periode selesai",
    };
  }

  const sql=db();
  const requestedScope = options?.scopeHash?.trim();
  const defaultGroupId = process.env.DEFAULT_GROUP_ID?.trim();

  let scopes: Array<Record<string, unknown>>;
  if (requestedScope) {
    scopes = await sql`SELECT scope_hash,observation_started_at FROM scopes WHERE scope_hash=${requestedScope} OR raw_scope_id=${requestedScope} LIMIT 1`;
    if (!scopes.length) return null;
  } else {
    const pinnedScopes = defaultGroupId
      ? await sql`SELECT scope_hash,observation_started_at FROM scopes WHERE raw_scope_id=${defaultGroupId} OR scope_hash=${defaultGroupId} LIMIT 1`
      : [];
    scopes = pinnedScopes.length
      ? pinnedScopes
      : await sql`SELECT scope_hash,observation_started_at FROM scopes WHERE is_active ORDER BY (kind='group') DESC,last_seen_at DESC LIMIT 1`;
  }

  const availableGroups: GroupOption[] | undefined = options?.includeGroupList
    ? (await sql`SELECT scope_hash,display_name FROM scopes WHERE is_active ORDER BY (kind='group') DESC,last_seen_at DESC`).map((row) => ({
        scopeHash: String(row.scope_hash),
        name: String(row.display_name),
      }))
    : undefined;

  const now=new Date(),currentPeriod=weeklyPeriodAt(now),lastPeriod=previousWeeklyPeriod(now);
  if (!scopes.length) {
    return {
      ...demo,isDemo:false,scopeHash:"",scopeName:"Belum ada grup",
      range:formatPeriod(currentPeriod),lastWeekRange:formatPeriod(lastPeriod),
      selectedWeekKey:currentPeriod.key,isCurrentWeek:true,
      availableWeeks:[{key:currentPeriod.key,label:"Minggu ini",isCurrent:true}],
      availableGroups,
      total:0,change:null,members:[],leaders:[],lastWeekMembers:[],safeCount:0,pendingCount:0,exemptCount:0,
      repeatViolators:[],weeklyTitles:[],
      week:demo.week.map((d)=>({...d,value:0,previous:0})),peak:{day:"Senin",value:0},
      countdown:remainingLabel(now,currentPeriod.endExclusive),
    };
  }

  const scopeHash=String(scopes[0].scope_hash);
  const earliestAt=scopes[0].observation_started_at ? new Date(String(scopes[0].observation_started_at)) : null;
  const weekPeriods=buildWeekPeriods(currentPeriod,earliestAt);
  const availableWeeks: WeekOption[]=weekPeriods.map((p,index)=>({
    key:p.key,
    label:index===0 ? "Minggu ini" : formatSelectorPeriod(p),
    isCurrent:index===0,
  }));
  const period=weekPeriods.find((p)=>p.key===weekKey) ?? currentPeriod;
  const isCurrentWeek=period.key===currentPeriod.key;

  const [snapshot,lastWeekSnapshot]=await Promise.all([
    getCompliance(scopeHash,period),
    period.key===lastPeriod.key ? Promise.resolve(null) : getCompliance(scopeHash,lastPeriod),
  ]);
  if (!snapshot) return demo;
  const resolvedLastWeek = period.key===lastPeriod.key ? snapshot : lastWeekSnapshot;
  if (resolvedLastWeek) {
    await syncViolationsForPeriod(resolvedLastWeek).catch(() => {});
  }

  const needsPictures =
    snapshot.members.some((m) => !m.pictureUrl) ||
    (resolvedLastWeek?.members ?? []).some((m) => !m.pictureUrl);
  const backfilled = needsPictures ? await backfillMissingPictures(scopeHash) : new Map<string, string>();
  const resolvePicture = (m: MemberCompliance) => m.pictureUrl ?? backfilled.get(m.userHash) ?? null;
  const membersWithPictures = snapshot.members.map((m) => ({ ...m, pictureUrl: resolvePicture(m) }));
  const lastWeekMembers: PodiumMember[]=(resolvedLastWeek?.members ?? []).map((m,index)=>({
    rank:index+1,userHash:m.userHash,name:m.name,pictureUrl:resolvePicture(m),count:m.count,
  }));

  const previousStart=new Date(period.start.getTime()-7*86400000);
  const [days,prevDays,totals,ingestion,repeatViolators,nightOwlRows,sundayClutchRows]=await Promise.all([
    sql`SELECT
      extract(isodow from occurred_at AT TIME ZONE 'Asia/Jakarta')::int AS iso_day,
      count(*)::int AS bubble_count
      FROM message_events WHERE scope_hash=${scopeHash} AND NOT is_unsent AND occurred_at>=${period.start.toISOString()} AND occurred_at<${period.endExclusive.toISOString()}
      GROUP BY 1 ORDER BY 1`,
    sql`SELECT
      extract(isodow from occurred_at AT TIME ZONE 'Asia/Jakarta')::int AS iso_day,
      count(*)::int AS bubble_count
      FROM message_events WHERE scope_hash=${scopeHash} AND NOT is_unsent AND occurred_at>=${previousStart.toISOString()} AND occurred_at<${period.start.toISOString()}
      GROUP BY 1 ORDER BY 1`,
    sql`SELECT
      count(*) FILTER(WHERE occurred_at>=${period.start.toISOString()} AND occurred_at<${period.endExclusive.toISOString()})::int current_count,
      count(*) FILTER(WHERE occurred_at>=${previousStart.toISOString()} AND occurred_at<${period.start.toISOString()})::int previous_count
      FROM message_events WHERE scope_hash=${scopeHash} AND NOT is_unsent`,
    sql`SELECT max(last_received_at) last_received_at,
      (COALESCE(sum(GREATEST(delivery_attempts-1,0)),0)+count(*) FILTER(WHERE was_redelivered AND delivery_attempts=1))::int redelivery_count
      FROM webhook_events WHERE scope_hash=${scopeHash}`,
    getRepeatViolators(scopeHash),
    sql`SELECT p.display_name, count(*)::int AS night_count
      FROM message_events m
      JOIN participants p ON p.scope_hash=m.scope_hash AND p.user_hash=m.user_hash
      WHERE m.scope_hash=${scopeHash} AND NOT m.is_unsent
        AND m.occurred_at>=${period.start.toISOString()} AND m.occurred_at<${period.endExclusive.toISOString()}
        AND extract(hour from m.occurred_at AT TIME ZONE 'Asia/Jakarta') < 5
      GROUP BY p.display_name ORDER BY night_count DESC, p.display_name ASC LIMIT 1`,
    sql`SELECT p.display_name,
        count(*) FILTER (WHERE extract(isodow from m.occurred_at AT TIME ZONE 'Asia/Jakarta') < 7)::int AS before_sun,
        count(*)::int AS total_week
      FROM message_events m
      JOIN participants p ON p.scope_hash=m.scope_hash AND p.user_hash=m.user_hash
      WHERE m.scope_hash=${scopeHash} AND NOT m.is_unsent
        AND m.occurred_at>=${period.start.toISOString()} AND m.occurred_at<${period.endExclusive.toISOString()}
      GROUP BY p.display_name
      HAVING count(*) >= ${snapshot.weeklyMinimum}
        AND count(*) FILTER (WHERE extract(isodow from m.occurred_at AT TIME ZONE 'Asia/Jakarta') < 7) < ${snapshot.weeklyMinimum}
      ORDER BY total_week DESC, p.display_name ASC LIMIT 1`,
  ]);

  const weeklyTitles: WeeklyTitle[] = [];
  if (nightOwlRows[0] && Number(nightOwlRows[0].night_count) > 0) {
    weeklyTitles.push({
      title: "Kalong",
      holder: String(nightOwlRows[0].display_name),
      detail: `${Number(nightOwlRows[0].night_count)} pesan (00.00-05.00 WIB)`,
    });
  }
  if (snapshot.complianceEnabled && sundayClutchRows[0]) {
    weeklyTitles.push({
      title: "Pejuang Deadline",
      holder: String(sundayClutchRows[0].display_name),
      detail: "Lolos target di hari Minggu",
    });
  }
  if (repeatViolators[0] && repeatViolators[0].violationCount > 0) {
    weeklyTitles.push({
      title: "Langganan Sidang",
      holder: repeatViolators[0].name,
      detail: `${repeatViolators[0].violationCount}x melanggar`,
    });
  }

  const names=["Sen","Sel","Rab","Kam","Jum","Sab","Min"],long=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
  const byDay=new Map(days.map((d)=>[Number(d.iso_day),Number(d.bubble_count)]));
  const prevByDay=new Map(prevDays.map((d)=>[Number(d.iso_day),Number(d.bubble_count)]));
  const week=names.map((day,index)=>({
    day,
    value:byDay.get(index+1)??0,
    previous:prevByDay.get(index+1)??0,
  }));
  const max=Math.max(...snapshot.members.map((m)=>m.count),1);
  const leaders=snapshot.members.map((m,index)=>({rank:index+1,name:m.name,count:m.count,share:Math.round(m.count/max*100),color:colors[index%colors.length]}));
  const current=Number(totals[0]?.current_count??0),previous=Number(totals[0]?.previous_count??0);
  const peakIndex=week.reduce((best,item,index)=>item.value>week[best].value?index:best,0);
  const compliance=complianceTotals(snapshot);
  return {
    isDemo:false,scopeHash,scopeName:snapshot.scopeName,range:formatPeriod(period),lastWeekRange:formatPeriod(lastPeriod),
    selectedWeekKey:period.key,isCurrentWeek,availableWeeks,availableGroups,
    total:current,change:previous?Math.round((current-previous)/previous*100):null,
    leaders,lastWeekMembers,week,peak:{day:long[peakIndex],value:week[peakIndex].value},
    lastEventLabel:freshnessLabel(ingestion[0]?.last_received_at),redeliveryCount:Number(ingestion[0]?.redelivery_count??0),
    members:membersWithPictures,safeCount:compliance.safe.length,pendingCount:compliance.pending.length,exemptCount:compliance.exempt.length,
    enforced:snapshot.enforced,complianceEnabled:snapshot.complianceEnabled,punishmentEnabled:snapshot.punishmentEnabled,
    repeatViolators,weeklyTitles,
    registryComplete:snapshot.registryComplete,reportedMemberCount:snapshot.reportedMemberCount,
    countdown:isCurrentWeek ? remainingLabel(now,period.endExclusive) : "Periode selesai",minimum:snapshot.weeklyMinimum,
  };
}
