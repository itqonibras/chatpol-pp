import assert from "node:assert/strict";
import test from "node:test";
import { CHATPOL_COMMANDS, classifyMessage } from "../lib/commands.ts";

test("pesan biasa dan sticker dihitung, command Chatpol tidak", () => {
  assert.equal(classifyMessage({ type: "text", text: "halo" }).countBubble, true);
  assert.equal(classifyMessage({ type: "text", text: "!chatpol" }).countBubble, false);
  assert.equal(classifyMessage({ type: "sticker" }).countBubble, true);
  assert.equal(classifyMessage({ type: "text", text: "!saya" }).countBubble, false);
});

test("seluruh command existing dikecualikan secara case-insensitive setelah trim", () => {
  for (const command of CHATPOL_COMMANDS) {
    const result = classifyMessage({ type: "text", text: `  ${command.toUpperCase()}  ` });
    assert.equal(result.command, command);
    assert.equal(result.countBubble, false);
  }
});

test("teks yang hanya menyerupai command tetap dihitung", () => {
  assert.equal(classifyMessage({ type: "text", text: "!chatpol sekarang" }).countBubble, true);
  assert.equal(classifyMessage({ type: "text", text: "halo !saya" }).countBubble, true);
});

test("!dev-saya-n diparse sebagai command !dev-saya dengan index badge", () => {
  const res = classifyMessage({ type: "text", text: " !DEV-SAYA-4 " });
  assert.equal(res.command, "!dev-saya");
  assert.equal(res.countBubble, false);
  assert.equal(res.devBadgeIndex, 4);
});
