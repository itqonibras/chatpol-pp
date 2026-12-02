export const CHATPOL_COMMANDS = [
  "!chatpol",
  "!saya",
  "!rank",
  "!bubble",
  "!residivis",
  "!setting",
  "!help",
  "!dev-cron",
  "!dev-saya",
] as const;

export type ChatpolCommand = (typeof CHATPOL_COMMANDS)[number];

export type CommandMessage = {
  type: string;
  text?: string;
};

export function classifyMessage(message: CommandMessage): {
  command: ChatpolCommand | null;
  countBubble: boolean;
  devBadgeIndex?: number;
} {
  if (message.type !== "text") return { command: null, countBubble: true };
  const normalized = message.text?.trim().toLowerCase() ?? "";

  const devSayaMatch = /^!dev-saya-(\d+)$/.exec(normalized);
  if (devSayaMatch) {
    return {
      command: "!dev-saya",
      countBubble: false,
      devBadgeIndex: Number(devSayaMatch[1]),
    };
  }

  const command = CHATPOL_COMMANDS.find((candidate) => candidate === normalized) ?? null;
  return { command, countBubble: command === null };
}
