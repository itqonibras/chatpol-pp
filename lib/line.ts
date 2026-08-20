type LineSource = { type: "user" | "group" | "room"; userId?: string; groupId?: string; roomId?: string };
type LineOperation = "reply" | "push" | "profile" | "scope" | "member-count" | "member-list";

const LINE_API_BASE_URL = "https://api.line.me/v2/bot";
export const LINE_API_TIMEOUT_MS = 4_000;
export const LINE_ENRICHMENT_TIMEOUT_MS = 1_000;

export class LineApiError extends Error {
  status: number;
  constructor(status: number) {
    super(`LINE API ${status}`);
    this.name = "LineApiError";
    this.status = status;
  }
}

export class LineTimeoutError extends Error {
  operation: LineOperation;
  constructor(operation: LineOperation) {
    super(`LINE ${operation} timed out`);
    this.name = "LineTimeoutError";
    this.operation = operation;
  }
}

export class LineNetworkError extends Error {
  operation: LineOperation;
  constructor(operation: LineOperation, options?: ErrorOptions) {
    super(`LINE ${operation} network error`, options);
    this.name = "LineNetworkError";
    this.operation = operation;
  }
}

export class LineConfigurationError extends Error {
  constructor() {
    super("LINE_CHANNEL_ACCESS_TOKEN belum diatur");
    this.name = "LineConfigurationError";
  }
}

export function lineFailureCode(error: unknown) {
  if (error instanceof LineTimeoutError) return "line_timeout";
  if (error instanceof LineApiError) return `line_http_${error.status}`;
  if (error instanceof LineNetworkError) return "line_network_error";
  if (error instanceof LineConfigurationError) return "line_config_error";
  return null;
}

function accessToken() {
  const value = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
  console.info(`line: access token present=${Boolean(value)}`);
  if (!value) throw new LineConfigurationError();
  return value;
}

function isAbort(error: unknown) {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

async function lineFetch(
  operation: LineOperation,
  path: string,
  init: RequestInit = {},
  timeoutMs = LINE_API_TIMEOUT_MS,
) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken()}`);
  const signal = AbortSignal.timeout(timeoutMs);
  console.info(`line ${operation}: fetch dispatch`);
  try {
    const response = await fetch(`${LINE_API_BASE_URL}${path}`, { ...init, headers, signal });
    console.info(`line ${operation}: response status=${response.status}`);
    return response;
  } catch (error) {
    const mapped = isAbort(error)
      ? new LineTimeoutError(operation)
      : new LineNetworkError(operation, { cause:error });
    console.warn(`line ${operation}: fetch error class=${lineFailureCode(mapped)}`);
    throw mapped;
  }
}

async function lineGet<T>(operation: LineOperation, path: string, timeoutMs = LINE_ENRICHMENT_TIMEOUT_MS): Promise<T> {
  const response = await lineFetch(operation, path, {}, timeoutMs);
  if (!response.ok) throw new LineApiError(response.status);
  return response.json() as Promise<T>;
}

export async function profileName(source: LineSource, timeoutMs = LINE_ENRICHMENT_TIMEOUT_MS) {
  if (!source.userId) return null;
  try {
    if (source.type === "group" && source.groupId) {
      return (await lineGet<{displayName?:string}>("profile", `/group/${source.groupId}/member/${source.userId}`, timeoutMs)).displayName ?? null;
    }
    if (source.type === "room" && source.roomId) {
      return (await lineGet<{displayName?:string}>("profile", `/room/${source.roomId}/member/${source.userId}`, timeoutMs)).displayName ?? null;
    }
    return (await lineGet<{displayName?:string}>("profile", `/profile/${source.userId}`, timeoutMs)).displayName ?? null;
  } catch {
    return null;
  }
}

export async function scopeName(source: LineSource, timeoutMs = LINE_ENRICHMENT_TIMEOUT_MS) {
  if (source.type === "user") return "Tes pribadi";
  if (source.type === "group" && source.groupId) {
    try {
      return (await lineGet<{groupName?:string}>("scope", `/group/${source.groupId}/summary`, timeoutMs)).groupName ?? "Grup LINE";
    } catch {
      return "Grup LINE";
    }
  }
  return "Chat LINE";
}

export async function replyText(replyToken: string, text: string, timeoutMs = LINE_API_TIMEOUT_MS) {
  const response = await lineFetch("reply", "/message/reply", {
    method: "POST",
    headers: { "Content-Type":"application/json" },
    body: JSON.stringify({ replyToken, messages:[{ type:"text", text }] }),
  }, timeoutMs);
  if (!response.ok) throw new LineApiError(response.status);
}

export async function pushText(to: string, text: string, retryKey: string) {
  const response = await lineFetch("push", "/message/push", {
    method: "POST",
    headers: { "Content-Type":"application/json", "X-Line-Retry-Key":retryKey },
    body: JSON.stringify({ to, messages:[{ type:"text", text }] }),
  });
  if (response.ok || response.status === 409) return;
  throw new LineApiError(response.status);
}

export async function groupMemberCount(groupId: string) {
  return (await lineGet<{count:number}>("member-count", `/group/${groupId}/members/count`)).count;
}

export async function groupMemberIds(groupId: string) {
  const ids: string[] = [];
  let continuationToken: string | undefined;
  do {
    const suffix = continuationToken ? `?start=${encodeURIComponent(continuationToken)}` : "";
    const page = await lineGet<{memberIds:string[];next?:string}>("member-list", `/group/${groupId}/members/ids${suffix}`);
    ids.push(...page.memberIds);
    continuationToken = page.next;
  } while (continuationToken);
  return ids;
}

export type { LineSource };
