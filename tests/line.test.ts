import assert from "node:assert/strict";
import test from "node:test";
import {
  LineApiError,
  LineConfigurationError,
  LineTimeoutError,
  lineFailureCode,
  profileName,
  replyText,
  type LineTransport,
  type LineTransportResponse,
} from "../lib/line.ts";
import { isDatabaseTimeout } from "../lib/db.ts";

const originalToken=process.env.LINE_CHANNEL_ACCESS_TOKEN;

test.afterEach(()=>{
  if (originalToken===undefined) delete process.env.LINE_CHANNEL_ACCESS_TOKEN;
  else process.env.LINE_CHANNEL_ACCESS_TOKEN=originalToken;
});

function response(status:number,payload:unknown={}): LineTransportResponse {
  return {status,ok:status>=200&&status<300,async json<T>() { return payload as T; }};
}

test("successful LINE reply memakai endpoint resmi dan Bearer token yang sudah di-trim",async()=>{
  process.env.LINE_CHANNEL_ACCESS_TOKEN="  channel-token\n";
  let dispatched=false;
  const transport: LineTransport=async(url,init)=>{
    dispatched=true;
    assert.equal(url,"https://api.line.me/v2/bot/message/reply");
    assert.equal(init.method,"POST");
    assert.equal(init.headers.get("authorization"),"Bearer channel-token");
    assert.equal(init.signal.aborted,false);
    return response(200);
  };
  await replyText("reply-token","private text",4_000,transport);
  assert.equal(dispatched,true);
});

for (const status of [400,401]) {
  test(`LINE ${status} dipetakan sebagai HTTP API error`,async()=>{
    process.env.LINE_CHANNEL_ACCESS_TOKEN="channel-token";
    const transport: LineTransport=async()=>response(status);
    await assert.rejects(
      replyText("reply-token","private text",4_000,transport),
      (error)=>error instanceof LineApiError
        && error.status===status
        && lineFailureCode(error)===`line_http_${status}`,
    );
  });
}

test("LINE network timeout dibatalkan dan tidak diklasifikasikan sebagai database timeout",async()=>{
  process.env.LINE_CHANNEL_ACCESS_TOKEN="channel-token";
  const transport: LineTransport=(_url,init)=>new Promise((_resolve,reject)=>{
    const rejectOnAbort=()=>reject(init.signal.reason);
    if (init.signal.aborted) rejectOnAbort();
    else init.signal.addEventListener("abort",rejectOnAbort,{once:true});
  });
  await assert.rejects(
    replyText("reply-token","private text",20,transport),
    (error)=>error instanceof LineTimeoutError
      && lineFailureCode(error)==="line_timeout"
      && !isDatabaseTimeout(error),
  );
});

test("AbortError dari transport dipetakan sebagai LINE timeout",async()=>{
  process.env.LINE_CHANNEL_ACCESS_TOKEN="channel-token";
  const transport: LineTransport=async()=>{throw new DOMException("aborted","AbortError");};
  await assert.rejects(
    replyText("reply-token","private text",4_000,transport),
    (error)=>error instanceof LineTimeoutError && lineFailureCode(error)==="line_timeout",
  );
});

test("line error code tetap terbaca tanpa mengandalkan instanceof lintas bundle",()=>{
  assert.equal(lineFailureCode({lineCode:"line_timeout"}),"line_timeout");
});

test("profile enrichment failure tetap best-effort",async()=>{
  process.env.LINE_CHANNEL_ACCESS_TOKEN="channel-token";
  const transport: LineTransport=async()=>{throw new TypeError("network unavailable");};
  const name=await profileName({type:"group",groupId:"group-id",userId:"user-id"},1_000,transport);
  assert.equal(name,null);
});

test("missing LINE token gagal sebelum request dispatch",async()=>{
  delete process.env.LINE_CHANNEL_ACCESS_TOKEN;
  let dispatched=false;
  const transport: LineTransport=async()=>{dispatched=true;return response(200);};
  await assert.rejects(replyText("reply-token","private text",4_000,transport),LineConfigurationError);
  assert.equal(dispatched,false);
});
