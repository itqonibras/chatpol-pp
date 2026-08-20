import { complianceTotals, getCompliance, type MemberCompliance } from "@/lib/compliance";
import { db, hasDatabase } from "@/lib/db";
import { formatPeriod, remainingLabel, WEEKLY_MINIMUM, weeklyPeriodAt } from "@/lib/weekly";

export type Leader = { rank:number;name:string;count:number;share:number;color:string };
export type DayStat = { day:string;value:number };
export type DashboardStats = {
  isDemo:boolean; scopeName:string; range:string; total:number; change:number|null;
  leaders:Leader[]; week:DayStat[]; peak:{day:string;value:number}; lastEventLabel:string; redeliveryCount:number;
  members:MemberCompliance[]; safeCount:number; pendingCount:number; exemptCount:number; enforced:boolean;
  registryComplete:boolean; reportedMemberCount:number|null; countdown:string; minimum:number;
};

const colors=["mint","peach","blue","violet"];
const demoMembers: MemberCompliance[]=[
  {userHash:"1",name:"Nibras",count:27,eligible:true,status:"safe",eligibleFrom:new Date(0)},
  {userHash:"2",name:"Kiki",count:13,eligible:true,status:"safe",eligibleFrom:new Date(0)},
  {userHash:"3",name:"Faiz",count:8,eligible:true,status:"pending",eligibleFrom:new Date(0)},
  {userHash:"4",name:"Bagas",count:0,eligible:true,status:"pending",eligibleFrom:new Date(0)},
];
const demo: DashboardStats={
  isDemo:true,scopeName:"Grup Contoh",range:"24–30 Agustus 2026",total:48,change:null,leaders:demoMembers.map((m,index)=>({rank:index+1,name:m.name,count:m.count,share:Math.round(m.count/27*100),color:colors[index%colors.length]})),
  week:[{day:"Sen",value:8},{day:"Sel",value:12},{day:"Rab",value:9},{day:"Kam",value:7},{day:"Jum",value:12},{day:"Sab",value:0},{day:"Min",value:0}],
  peak:{day:"Selasa",value:12},lastEventLabel:"Data demo",redeliveryCount:0,members:demoMembers,
  safeCount:2,pendingCount:2,exemptCount:0,enforced:true,registryComplete:true,reportedMemberCount:4,countdown:"2 hari 4 jam",minimum:WEEKLY_MINIMUM,
};

function freshnessLabel(value: unknown) {
  if (!value) return "Belum ada event";
  const minutes=Math.floor(Math.max(0,Date.now()-new Date(String(value)).getTime())/60_000);
  if (minutes<1) return "Baru saja diperbarui";
  if (minutes<60) return `Diperbarui ${minutes} mnt lalu`;
  const hours=Math.floor(minutes/60);
  return hours<24?`Diperbarui ${hours} jam lalu`:`Diperbarui ${Math.floor(hours/24)} hari lalu`;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  if (!hasDatabase()) return demo;
  const sql=db();
  const scopes=await sql`SELECT scope_hash FROM scopes WHERE is_active ORDER BY (kind='group') DESC,last_seen_at DESC LIMIT 1`;
  if (!scopes.length) return {...demo,isDemo:false,scopeName:"Belum ada grup",total:0,members:[],leaders:[],safeCount:0,pendingCount:0,exemptCount:0,week:demo.week.map((d)=>({...d,value:0}))};
  const now=new Date(),period=weeklyPeriodAt(now),scopeHash=String(scopes[0].scope_hash);
  const snapshot=await getCompliance(scopeHash,period);
  if (!snapshot) return demo;
  const days=await sql`SELECT
    extract(isodow from occurred_at AT TIME ZONE 'Asia/Jakarta')::int AS iso_day,
    count(*)::int AS bubble_count
    FROM message_events WHERE scope_hash=${scopeHash} AND NOT is_unsent AND occurred_at>=${period.start.toISOString()} AND occurred_at<${period.endExclusive.toISOString()}
    GROUP BY 1 ORDER BY 1`;
  const previousStart=new Date(period.start.getTime()-7*86400000);
  const totals=await sql`SELECT
    count(*) FILTER(WHERE occurred_at>=${period.start.toISOString()} AND occurred_at<${period.endExclusive.toISOString()})::int current_count,
    count(*) FILTER(WHERE occurred_at>=${previousStart.toISOString()} AND occurred_at<${period.start.toISOString()})::int previous_count
    FROM message_events WHERE scope_hash=${scopeHash} AND NOT is_unsent`;
  const ingestion=await sql`SELECT max(last_received_at) last_received_at,
    (COALESCE(sum(GREATEST(delivery_attempts-1,0)),0)+count(*) FILTER(WHERE was_redelivered AND delivery_attempts=1))::int redelivery_count
    FROM webhook_events WHERE scope_hash=${scopeHash}`;
  const names=["Sen","Sel","Rab","Kam","Jum","Sab","Min"],long=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
  const byDay=new Map(days.map((d)=>[Number(d.iso_day),Number(d.bubble_count)]));
  const week=names.map((day,index)=>({day,value:byDay.get(index+1)??0}));
  const max=Math.max(...snapshot.members.map((m)=>m.count),1);
  const leaders=snapshot.members.map((m,index)=>({rank:index+1,name:m.name,count:m.count,share:Math.round(m.count/max*100),color:colors[index%colors.length]}));
  const current=Number(totals[0]?.current_count??0),previous=Number(totals[0]?.previous_count??0);
  const peakIndex=week.reduce((best,item,index)=>item.value>week[best].value?index:best,0);
  const compliance=complianceTotals(snapshot);
  return {
    isDemo:false,scopeName:snapshot.scopeName,range:formatPeriod(period),total:current,
    change:previous?Math.round((current-previous)/previous*100):null,leaders,week,peak:{day:long[peakIndex],value:week[peakIndex].value},
    lastEventLabel:freshnessLabel(ingestion[0]?.last_received_at),redeliveryCount:Number(ingestion[0]?.redelivery_count??0),
    members:snapshot.members,safeCount:compliance.safe.length,pendingCount:compliance.pending.length,exemptCount:compliance.exempt.length,
    enforced:snapshot.enforced,registryComplete:snapshot.registryComplete,reportedMemberCount:snapshot.reportedMemberCount,
    countdown:remainingLabel(now,period.endExclusive),minimum:WEEKLY_MINIMUM,
  };
}
