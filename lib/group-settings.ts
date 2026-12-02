import { db, hasDatabase } from "@/lib/db";
import { WEEKLY_MINIMUM } from "@/lib/weekly";

export const PREBUILT_PUNISHMENTS = [
  "Traktir kopi atau es teh pas nongkrong",
  "Kirim voice note nyanyi 15 detik di grup",
  "Ganti foto profil 24 jam sesuai pilihan grup",
  "Bikin pantun minta maaf di grup",
  "Kirim foto muka bangun tidur",
  "Jadi notulen / bendahara nongkrong berikutnya",
  "Ceritain 1 pengalaman paling malu di grup",
  "Bikin stiker wajah sendiri untuk grup",
] as const;

export type GroupSettings = {
  weeklyMinimum: number;
  complianceEnabled: boolean;
  punishmentEnabled: boolean;
  reminderEnabled: boolean;
  weeklyReportEnabled: boolean;
  punishments: string[];
};

export const DEFAULT_GROUP_SETTINGS: GroupSettings = {
  weeklyMinimum: WEEKLY_MINIMUM,
  complianceEnabled: true,
  punishmentEnabled: true,
  reminderEnabled: true,
  weeklyReportEnabled: true,
  punishments: [...PREBUILT_PUNISHMENTS.slice(0, 6)],
};

export function sanitizePunishments(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim().slice(0, 120);
    if (!trimmed || seen.has(trimmed.toLowerCase())) continue;
    seen.add(trimmed.toLowerCase());
    cleaned.push(trimmed);
    if (cleaned.length >= 20) break;
  }
  return cleaned;
}

export function resolveActivePunishments(stored: unknown): string[] {
  const cleaned = sanitizePunishments(stored);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_GROUP_SETTINGS.punishments];
}

export async function getGroupSettings(scopeHash: string): Promise<GroupSettings> {
  if (!hasDatabase() || !scopeHash) return { ...DEFAULT_GROUP_SETTINGS };
  const sql = db();
  const rows = await sql`
    SELECT weekly_minimum, compliance_enabled, punishment_enabled, reminder_enabled, weekly_report_enabled, punishments
    FROM scopes WHERE scope_hash=${scopeHash} LIMIT 1`;
  const row = rows[0];
  if (!row) return { ...DEFAULT_GROUP_SETTINGS };
  return {
    weeklyMinimum: Math.max(1, Number(row.weekly_minimum ?? WEEKLY_MINIMUM)),
    complianceEnabled: row.compliance_enabled !== false,
    punishmentEnabled: row.punishment_enabled !== false,
    reminderEnabled: row.reminder_enabled !== false,
    weeklyReportEnabled: row.weekly_report_enabled !== false,
    punishments: resolveActivePunishments(row.punishments),
  };
}

export async function updateGroupSettings(
  scopeHash: string,
  patch: Partial<GroupSettings>,
): Promise<GroupSettings> {
  const current = await getGroupSettings(scopeHash);
  const complianceEnabled =
    typeof patch.complianceEnabled === "boolean"
      ? patch.complianceEnabled
      : current.complianceEnabled;
  const next: GroupSettings = {
    weeklyMinimum:
      patch.weeklyMinimum !== undefined && Number.isFinite(patch.weeklyMinimum)
        ? Math.max(1, Math.min(200, Math.round(patch.weeklyMinimum)))
        : current.weeklyMinimum,
    complianceEnabled,
    punishmentEnabled: complianceEnabled
      ? typeof patch.punishmentEnabled === "boolean"
        ? patch.punishmentEnabled
        : current.punishmentEnabled
      : false,
    reminderEnabled:
      typeof patch.reminderEnabled === "boolean"
        ? patch.reminderEnabled
        : current.reminderEnabled,
    weeklyReportEnabled:
      typeof patch.weeklyReportEnabled === "boolean"
        ? patch.weeklyReportEnabled
        : current.weeklyReportEnabled,
    punishments:
      patch.punishments !== undefined
        ? sanitizePunishments(patch.punishments)
        : current.punishments,
  };

  if (!hasDatabase()) return next;
  const sql = db();
  await sql`
    UPDATE scopes SET
      weekly_minimum=${next.weeklyMinimum},
      compliance_enabled=${next.complianceEnabled},
      punishment_enabled=${next.punishmentEnabled},
      reminder_enabled=${next.reminderEnabled},
      weekly_report_enabled=${next.weeklyReportEnabled},
      punishments=${JSON.stringify(next.punishments)}::jsonb
    WHERE scope_hash=${scopeHash}`;
  return {
    ...next,
    punishments: resolveActivePunishments(next.punishments),
  };
}
