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

test("tag @Chatpol di awal pesan (resmi maupun manual) diparse dengan benar", () => {
  const selfTagStatus = classifyMessage({
    type: "text",
    text: "@Chatpol PP status",
    mention: { mentionees: [{ index: 0, length: 11, type: "user", isSelf: true }] },
  });
  assert.equal(selfTagStatus.command, "!chatpol");
  assert.equal(selfTagStatus.countBubble, false);

  const tagOnly = classifyMessage({
    type: "text",
    text: "@Chatpol PP",
    mention: { mentionees: [{ index: 0, length: 11, type: "user", isSelf: true }] },
  });
  assert.equal(tagOnly.command, "!help");
  assert.equal(tagOnly.countBubble, false);

  const unknownCmd = classifyMessage({
    type: "text",
    text: "@chatpol apaan sih",
  });
  assert.equal(unknownCmd.command, "!unknown");
  assert.equal(unknownCmd.countBubble, false);

  const manualHukuman = classifyMessage({
    type: "text",
    text: "@Chatpol hukuman",
  });
  assert.equal(manualHukuman.command, "!hukuman");
  assert.equal(manualHukuman.countBubble, false);

  const devSayaMention = classifyMessage({
    type: "text",
    text: "@chatpol dev-saya-7",
  });
  assert.equal(devSayaMention.command, "!dev-saya");
  assert.equal(devSayaMention.devBadgeIndex, 7);
  assert.equal(devSayaMention.countBubble, false);

  const midSentence = classifyMessage({
    type: "text",
    text: "nanti kena @Chatpol PP nih",
    mention: { mentionees: [{ index: 11, length: 11, type: "user", isSelf: true }] },
  });
  assert.equal(midSentence.command, null);
  assert.equal(midSentence.countBubble, true);
});
