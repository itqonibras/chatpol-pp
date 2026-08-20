import assert from "node:assert/strict";
import test from "node:test";
import {
  LineApiError,
  LineConfigurationError,
  LineTimeoutError,
  lineFailureCode,
  profileName,
  replyText,
} from "../lib/line.ts";
import { isDatabaseTimeout } from "../lib/db.ts";

const originalFetch = globalThis.fetch;
const originalToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalToken === undefined) delete process.env.LINE_CHANNEL_ACCESS_TOKEN;
  else process.env.LINE_CHANNEL_ACCESS_TOKEN = originalToken;
});

test("successful LINE reply memakai endpoint resmi dan Bearer token yang sudah di-trim", async () => {
  process.env.LINE_CHANNEL_ACCESS_TOKEN = "  channel-token\n";
  let dispatched = false;
  globalThis.fetch = async (input, init) => {
    dispatched = true;
    assert.equal(String(input), "https://api.line.me/v2/bot/message/reply");
    assert.equal(init?.method, "POST");
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer channel-token");
    return new Response(null, { status:200 });
  };

  await replyText("reply-token", "private text");
  assert.equal(dispatched, true);
});

for (const status of [400, 401]) {
  test(`LINE ${status} dipetakan sebagai HTTP API error`, async () => {
    process.env.LINE_CHANNEL_ACCESS_TOKEN = "channel-token";
    globalThis.fetch = async () => new Response(null, { status });
    await assert.rejects(
      replyText("reply-token", "private text"),
      (error) => error instanceof LineApiError
        && error.status === status
        && lineFailureCode(error) === `line_http_${status}`,
    );
  });
}

test("LINE network timeout dibatalkan dan tidak diklasifikasikan sebagai database timeout", async () => {
  process.env.LINE_CHANNEL_ACCESS_TOKEN = "channel-token";
  globalThis.fetch = (_input, init) => new Promise((_resolve, reject) => {
    const signal = init?.signal;
    assert.ok(signal);
    const rejectOnAbort = () => reject(signal.reason);
    if (signal.aborted) rejectOnAbort();
    else signal.addEventListener("abort", rejectOnAbort, { once:true });
  });

  await assert.rejects(
    replyText("reply-token", "private text", 20),
    (error) => error instanceof LineTimeoutError
      && lineFailureCode(error) === "line_timeout"
      && !isDatabaseTimeout(error),
  );
});

test("AbortError dari fetch dipetakan sebagai LINE timeout", async () => {
  process.env.LINE_CHANNEL_ACCESS_TOKEN = "channel-token";
  globalThis.fetch = async () => { throw new DOMException("aborted", "AbortError"); };
  await assert.rejects(
    replyText("reply-token", "private text"),
    (error) => error instanceof LineTimeoutError && lineFailureCode(error) === "line_timeout",
  );
});

test("profile enrichment failure tetap best-effort", async () => {
  process.env.LINE_CHANNEL_ACCESS_TOKEN = "channel-token";
  globalThis.fetch = async () => { throw new TypeError("network unavailable"); };
  const name = await profileName({ type:"group", groupId:"group-id", userId:"user-id" });
  assert.equal(name, null);
});

test("missing LINE token gagal sebelum fetch dispatch", async () => {
  delete process.env.LINE_CHANNEL_ACCESS_TOKEN;
  let dispatched = false;
  globalThis.fetch = async () => {
    dispatched = true;
    return new Response(null, { status:200 });
  };
  await assert.rejects(replyText("reply-token", "private text"), LineConfigurationError);
  assert.equal(dispatched, false);
});
