export const CHATPOL_COMMANDS = [
  "!chatpol",
  "!saya",
  "!rank",
  "!bubble",
  "!residivis",
  "!hukuman",
  "!lunas",
  "!setting",
  "!help",
  "!dev-cron",
  "!dev-saya",
] as const;

export type ChatpolCommand = (typeof CHATPOL_COMMANDS)[number] | "!unknown";

export type LineMentionee = {
  index: number;
  length: number;
  type: string;
  userId?: string;
  isSelf?: boolean;
};

export type CommandMessage = {
  type: string;
  text?: string;
  mention?: { mentionees?: LineMentionee[] };
};

const MENTION_COMMAND_MAP: Record<string, Exclude<ChatpolCommand, "!unknown">> = {
  status: "!chatpol",
  cek: "!chatpol",
  chatpol: "!chatpol",
  saya: "!saya",
  rank: "!rank",
  bubble: "!rank",
  residivis: "!residivis",
  hukuman: "!hukuman",
  lunas: "!lunas",
  setting: "!setting",
  help: "!help",
  "dev-cron": "!dev-cron",
  "dev-saya": "!dev-saya",
};

function extractLeadingBotMentionRemainder(message: CommandMessage): string | null {
  const raw = message.text ?? "";
  const leadingSpaces = raw.length - raw.trimStart().length;
  const selfMention = message.mention?.mentionees?.find(
    (item) => item.isSelf === true && item.index === leadingSpaces,
  );
  if (selfMention) {
    return raw.slice(selfMention.index + selfMention.length).trim();
  }

  const trimmed = raw.trim();
  const manualMatch = /^@chatpol(?:\s+pp)?(?:\s+([\s\S]*)|$)/i.exec(trimmed);
  if (manualMatch) {
    return (manualMatch[1] ?? "").trim();
  }

  return null;
}

export function classifyMessage(message: CommandMessage): {
  command: ChatpolCommand | null;
  countBubble: boolean;
  devBadgeIndex?: number;
} {
  if (message.type !== "text") return { command: null, countBubble: true };

  const mentionRemainder = extractLeadingBotMentionRemainder(message);
  if (mentionRemainder !== null) {
    if (!mentionRemainder) {
      return { command: "!help", countBubble: false };
    }
    const normalizedArg = mentionRemainder.toLowerCase();
    const devSayaMatch = /^dev-saya-(\d+)$/.exec(normalizedArg);
    if (devSayaMatch) {
      return {
        command: "!dev-saya",
        countBubble: false,
        devBadgeIndex: Number(devSayaMatch[1]),
      };
    }
    const mapped = MENTION_COMMAND_MAP[normalizedArg];
    if (mapped) {
      return { command: mapped, countBubble: false };
    }
    return { command: "!unknown", countBubble: false };
  }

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
