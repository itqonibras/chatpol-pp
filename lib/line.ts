import { request as httpsRequest } from "node:https";

type LineSource = { type: "user" | "group" | "room"; userId?: string; groupId?: string; roomId?: string };
type LineOperation = "reply" | "push" | "profile" | "scope" | "member-count" | "member-list";
type LineFailureCode = "line_timeout" | `line_http_${number}` | "line_network_error" | "line_config_error";

export type LineTransportResponse = {
  status: number;
  ok: boolean;
  json<T>(): Promise<T>;
};

export type LineTransport = (url: string, init: {
  operation: LineOperation;
  method: string;
  headers: Headers;
  body?: string;
  signal: AbortSignal;
}) => Promise<LineTransportResponse>;

const LINE_API_BASE_URL = "https://api.line.me/v2/bot";
export const LINE_API_TIMEOUT_MS = 4_000;
export const LINE_ENRICHMENT_TIMEOUT_MS = 1_000;

export class LineApiError extends Error {
  status: number;
  lineCode: LineFailureCode;
  constructor(status: number) {
    super(`LINE API ${status}`);
    this.name = "LineApiError";
    this.status = status;
    this.lineCode = `line_http_${status}`;
  }
}

export class LineTimeoutError extends Error {
  operation: LineOperation;
  lineCode: LineFailureCode = "line_timeout";
  constructor(operation: LineOperation) {
    super(`LINE ${operation} timed out`);
    this.name = "LineTimeoutError";
    this.operation = operation;
  }
}

export class LineNetworkError extends Error {
  operation: LineOperation;
  lineCode: LineFailureCode = "line_network_error";
  constructor(operation: LineOperation, options?: ErrorOptions) {
    super(`LINE ${operation} network error`, options);
    this.name = "LineNetworkError";
    this.operation = operation;
  }
}

export class LineConfigurationError extends Error {
  lineCode: LineFailureCode = "line_config_error";
  constructor() {
    super("LINE_CHANNEL_ACCESS_TOKEN belum diatur");
    this.name = "LineConfigurationError";
  }
}

export function lineFailureCode(error: unknown) {
  if (error && typeof error === "object" && "lineCode" in error) {
    const code = (error as {lineCode?:unknown}).lineCode;
    if (typeof code === "string" && /^(line_timeout|line_http_\d+|line_network_error|line_config_error)$/.test(code)) {
      return code as LineFailureCode;
    }
  }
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

const nodeHttpsTransport: LineTransport = (url,init) => new Promise((resolve,reject) => {
  const body=init.body;
  const headers=Object.fromEntries(init.headers.entries());
  if (body!==undefined && !init.headers.has("Content-Length")) {
    headers["content-length"]=String(Buffer.byteLength(body));
  }
  const request=httpsRequest(new URL(url),{
    method:init.method,
    headers,
    family:4,
    signal:init.signal,
  },(response)=>{
    const chunks: Buffer[]=[];
    response.on("data",(chunk:Buffer)=>chunks.push(chunk));
    response.once("end",()=>{
      const status=response.statusCode ?? 500;
      const payload=Buffer.concat(chunks).toString("utf8");
      resolve({
        status,
        ok:status>=200 && status<300,
        async json<T>() { return JSON.parse(payload) as T; },
      });
    });
  });
  request.once("socket",(socket)=>{
    console.info(`line ${init.operation}: socket assigned`);
    socket.once("lookup",(error,_address,family)=>{
      console.info(`line ${init.operation}: dns ${error ? "failed" : `resolved family=${family}`}`);
    });
    socket.once("connect",()=>console.info(`line ${init.operation}: tcp connected`));
    socket.once("secureConnect",()=>console.info(`line ${init.operation}: tls connected`));
  });
  request.once("error",reject);
  if (body!==undefined) request.write(body);
  request.end();
});

async function lineFetch(
  operation: LineOperation,
  path: string,
  init: RequestInit = {},
  timeoutMs = LINE_API_TIMEOUT_MS,
  transport: LineTransport = nodeHttpsTransport,
) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken()}`);
  const signal = AbortSignal.timeout(timeoutMs);
  console.info(`line ${operation}: request dispatch transport=node_https_ipv4`);
  try {
    const response = await transport(`${LINE_API_BASE_URL}${path}`, {
      operation,
      method:init.method ?? "GET",
      headers,
      body:typeof init.body === "string" ? init.body : undefined,
      signal,
    });
    console.info(`line ${operation}: response status=${response.status}`);
    return response;
  } catch (error) {
    const mapped = isAbort(error)
      ? new LineTimeoutError(operation)
      : new LineNetworkError(operation, { cause:error });
    console.warn(`line ${operation}: request error class=${lineFailureCode(mapped)}`);
    throw mapped;
  }
}

async function lineGet<T>(operation: LineOperation, path: string, timeoutMs = LINE_ENRICHMENT_TIMEOUT_MS, transport?: LineTransport): Promise<T> {
  const response = await lineFetch(operation, path, {}, timeoutMs, transport);
  if (!response.ok) throw new LineApiError(response.status);
  return response.json<T>();
}

export type LineProfile = { displayName: string | null; pictureUrl: string | null };

export async function profileInfo(source: LineSource, timeoutMs = LINE_ENRICHMENT_TIMEOUT_MS, transport?: LineTransport): Promise<LineProfile | null> {
  if (!source.userId) return null;
  try {
    const path =
      source.type === "group" && source.groupId
        ? `/group/${source.groupId}/member/${source.userId}`
        : source.type === "room" && source.roomId
          ? `/room/${source.roomId}/member/${source.userId}`
          : `/profile/${source.userId}`;
    const data = await lineGet<{ displayName?: string; pictureUrl?: string }>("profile", path, timeoutMs, transport);
    return {
      displayName: data.displayName ?? null,
      pictureUrl: data.pictureUrl ?? null,
    };
  } catch {
    return null;
  }
}

export async function profileName(source: LineSource, timeoutMs = LINE_ENRICHMENT_TIMEOUT_MS, transport?: LineTransport) {
  return (await profileInfo(source, timeoutMs, transport))?.displayName ?? null;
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

export type LineOutboundMessage =
  | { type: "text"; text: string }
  | { type: "image"; originalContentUrl: string; previewImageUrl: string }
  | { type: "flex"; altText: string; contents: Record<string, unknown> };

export async function replyMessages(
  replyToken: string,
  messages: LineOutboundMessage[],
  timeoutMs = LINE_API_TIMEOUT_MS,
  transport?: LineTransport,
) {
  const response = await lineFetch("reply", "/message/reply", {
    method: "POST",
    headers: { "Content-Type":"application/json" },
    body: JSON.stringify({ replyToken, messages }),
  }, timeoutMs, transport);
  if (!response.ok) throw new LineApiError(response.status);
}

export async function replyText(replyToken: string, text: string, timeoutMs = LINE_API_TIMEOUT_MS, transport?: LineTransport) {
  return replyMessages(replyToken, [{ type:"text", text }], timeoutMs, transport);
}

export async function pushMessages(to: string, messages: LineOutboundMessage[], retryKey: string) {
  const response = await lineFetch("push", "/message/push", {
    method: "POST",
    headers: { "Content-Type":"application/json", "X-Line-Retry-Key":retryKey },
    body: JSON.stringify({ to, messages }),
  });
  if (response.ok || response.status === 409) return;
  throw new LineApiError(response.status);
}

export async function pushText(to: string, text: string, retryKey: string) {
  return pushMessages(to, [{ type:"text", text }], retryKey);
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
