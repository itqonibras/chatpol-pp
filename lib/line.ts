type LineSource = { type: "user" | "group" | "room"; userId?: string; groupId?: string; roomId?: string };

const api = "https://api.line.me/v2/bot";
export const LINE_API_TIMEOUT_MS = 4_000;

function token() {
  const value = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!value) throw new Error("LINE_CHANNEL_ACCESS_TOKEN belum diatur");
  return value;
}

async function lineGet<T>(path: string): Promise<T> {
  const response = await fetch(`${api}${path}`, {
    headers: { Authorization: `Bearer ${token()}` },
    signal: AbortSignal.timeout(LINE_API_TIMEOUT_MS),
  });
  if (!response.ok) throw new LineApiError(response.status);
  return response.json() as Promise<T>;
}

export class LineApiError extends Error {
  constructor(public status: number) { super(`LINE API ${status}`); }
}

export async function profileName(source: LineSource) {
  if (!source.userId) return null;
  try {
    if (source.type === "group" && source.groupId) {
      return (await lineGet<{displayName?:string}>(`/group/${source.groupId}/member/${source.userId}`)).displayName ?? null;
    }
    if (source.type === "room" && source.roomId) {
      return (await lineGet<{displayName?:string}>(`/room/${source.roomId}/member/${source.userId}`)).displayName ?? null;
    }
    return (await lineGet<{displayName?:string}>(`/profile/${source.userId}`)).displayName ?? null;
  } catch { return null; }
}

export async function scopeName(source: LineSource) {
  if (source.type === "user") return "Tes pribadi";
  if (source.type === "group" && source.groupId) {
    try { return (await lineGet<{groupName?:string}>(`/group/${source.groupId}/summary`)).groupName ?? "Grup LINE"; }
    catch { return "Grup LINE"; }
  }
  return "Chat LINE";
}

export async function replyText(replyToken: string, text: string) {
  const response = await fetch(`${api}/message/reply`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ replyToken, messages: [{ type: "text", text }] }),
    signal: AbortSignal.timeout(LINE_API_TIMEOUT_MS),
  });
  if (!response.ok) throw new LineApiError(response.status);
}

export async function pushText(to: string, text: string, retryKey: string) {
  const response = await fetch(`${api}/message/push`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
      "X-Line-Retry-Key": retryKey,
    },
    body: JSON.stringify({ to, messages: [{ type: "text", text }] }),
    signal: AbortSignal.timeout(LINE_API_TIMEOUT_MS),
  });
  if (response.ok || response.status === 409) return;
  throw new LineApiError(response.status);
}

export async function groupMemberCount(groupId: string) {
  return (await lineGet<{count:number}>(`/group/${groupId}/members/count`)).count;
}

export async function groupMemberIds(groupId: string) {
  const ids: string[] = [];
  let continuationToken: string | undefined;
  do {
    const suffix = continuationToken ? `?start=${encodeURIComponent(continuationToken)}` : "";
    const page = await lineGet<{memberIds:string[];next?:string}>(`/group/${groupId}/members/ids${suffix}`);
    ids.push(...page.memberIds);
    continuationToken = page.next;
  } while (continuationToken);
  return ids;
}

export type { LineSource };
