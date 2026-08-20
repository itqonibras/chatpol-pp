import type { WeeklyPeriod } from "@/lib/weekly";

export function messageEventKey(messageId: string) {
  return messageId;
}

export function weeklyReportIdentity(scopeHash: string, period: WeeklyPeriod) {
  return `${scopeHash}:${period.key}`;
}

export async function lineRetryUuid(identity: string) {
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(identity))).slice(0,16);
  bytes[6]=(bytes[6]&0x0f)|0x50;
  bytes[8]=(bytes[8]&0x3f)|0x80;
  const hex=[...bytes].map((item)=>item.toString(16).padStart(2,"0")).join("");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
