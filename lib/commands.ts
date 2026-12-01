export const CHATPOL_COMMANDS = [
  "!chatpol",
  "!saya",
  "!rank",
  "!bubble",
  "!help",
  "!dev-chatpol",
  "!dev-saya",
  "!dev-rank",
  "!dev-help",
  "!dev-cron",
] as const;

export type ChatpolCommand = (typeof CHATPOL_COMMANDS)[number];

export type CommandMessage = {
  type: string;
  text?: string;
};

export function classifyMessage(message: CommandMessage): {
  command: ChatpolCommand | null;
  countBubble: boolean;
} {
  if (message.type !== "text") return { command: null, countBubble: true };
  const normalized = message.text?.trim().toLowerCase();
  const command = CHATPOL_COMMANDS.find((candidate) => candidate === normalized) ?? null;
  return { command, countBubble: command === null };
}
