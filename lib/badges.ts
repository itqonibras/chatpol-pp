import { db, hasDatabase } from "@/lib/db";

export type BadgeKey =
  | "raja-panggung"
  | "langganan-sidang"
  | "hantu-grup"
  | "kalong"
  | "anak-pagi"
  | "kolektor-stiker"
  | "tukang-pap"
  | "pejuang-deadline"
  | "warga-teladan"
  | "warga-santai";

export type UserBadge = {
  key: BadgeKey;
  title: string;
  accentColor: string;
  pedestalBg: string;
};

export const BADGE_CATALOG: readonly UserBadge[] = [
  { key: "raja-panggung", title: "Raja Panggung", accentColor: "#E0B45A", pedestalBg: "#4a3414" },
  { key: "langganan-sidang", title: "Langganan Sidang", accentColor: "#E89B6C", pedestalBg: "#3d1b18" },
  { key: "hantu-grup", title: "Hantu Grup", accentColor: "#C8CDD3", pedestalBg: "#22141a" },
  { key: "kalong", title: "Kalong", accentColor: "#E0B45A", pedestalBg: "#2c1622" },
  { key: "anak-pagi", title: "Anak Pagi", accentColor: "#F5C76B", pedestalBg: "#3b2816" },
  { key: "kolektor-stiker", title: "Kolektor Stiker", accentColor: "#E59866", pedestalBg: "#361a18" },
  { key: "tukang-pap", title: "Tukang Pap", accentColor: "#E07A8C", pedestalBg: "#331720" },
  { key: "pejuang-deadline", title: "Pejuang Deadline", accentColor: "#E89B6C", pedestalBg: "#381c16" },
  { key: "warga-teladan", title: "Warga Teladan", accentColor: "#7CC99A", pedestalBg: "#1d2b22" },
  { key: "warga-santai", title: "Warga Santai", accentColor: "#9EC5D6", pedestalBg: "#1d2530" },
] as const;

const BY_KEY = new Map<BadgeKey, UserBadge>(BADGE_CATALOG.map((b) => [b.key, b]));

export function badgeByKey(key: BadgeKey): UserBadge {
  return BY_KEY.get(key) ?? BADGE_CATALOG[8];
}

export function badgeByIndex(oneBasedIndex: number): UserBadge {
  const safe = Number.isFinite(oneBasedIndex) ? Math.floor(oneBasedIndex) : 1;
  const idx = ((safe - 1) % BADGE_CATALOG.length + BADGE_CATALOG.length) % BADGE_CATALOG.length;
  return BADGE_CATALOG[idx];
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1_000;

export async function getUserBadge(
  scopeHash: string,
  userHash: string,
  isSafeThisWeek: boolean,
): Promise<UserBadge> {
  if (!hasDatabase()) {
    return isSafeThisWeek ? badgeByKey("warga-teladan") : badgeByKey("warga-santai");
  }

  const sql = db();
  const since = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();

  const [activityRows, topRows, violationRows] = await Promise.all([
    sql`SELECT
        count(*)::int AS total,
        count(*) FILTER (WHERE extract(hour from occurred_at AT TIME ZONE 'Asia/Jakarta') < 5)::int AS night_count,
        count(*) FILTER (WHERE extract(hour from occurred_at AT TIME ZONE 'Asia/Jakarta') BETWEEN 5 AND 9)::int AS morning_count,
        count(*) FILTER (WHERE message_type = 'sticker')::int AS sticker_count,
        count(*) FILTER (WHERE message_type IN ('image', 'video'))::int AS media_count,
        count(*) FILTER (WHERE extract(isodow from occurred_at AT TIME ZONE 'Asia/Jakarta') = 7)::int AS sunday_count
      FROM message_events
      WHERE scope_hash=${scopeHash} AND user_hash=${userHash}
        AND NOT is_unsent AND occurred_at >= ${since}`,
    sql`SELECT user_hash, count(*)::int AS total
      FROM message_events
      WHERE scope_hash=${scopeHash} AND NOT is_unsent AND occurred_at >= ${since}
      GROUP BY user_hash
      ORDER BY total DESC LIMIT 1`,
    sql`SELECT count(*)::int AS violations
      FROM weekly_violations
      WHERE scope_hash=${scopeHash} AND user_hash=${userHash}`.catch(() => []),
  ]);

  const stats = activityRows[0];
  const total = Number(stats?.total ?? 0);
  const nightCount = Number(stats?.night_count ?? 0);
  const morningCount = Number(stats?.morning_count ?? 0);
  const stickerCount = Number(stats?.sticker_count ?? 0);
  const mediaCount = Number(stats?.media_count ?? 0);
  const sundayCount = Number(stats?.sunday_count ?? 0);
  const violations = Number(violationRows[0]?.violations ?? 0);
  const isTop1 =
    topRows[0] && String(topRows[0].user_hash) === userHash && Number(topRows[0].total) >= 10;

  if (isTop1) return badgeByKey("raja-panggung");
  if (violations >= 2) return badgeByKey("langganan-sidang");
  if (total <= 3) return badgeByKey("hantu-grup");
  if (total >= 5 && nightCount / total >= 0.3) return badgeByKey("kalong");
  if (total >= 5 && morningCount / total >= 0.35) return badgeByKey("anak-pagi");
  if (total >= 5 && stickerCount / total >= 0.35) return badgeByKey("kolektor-stiker");
  if (total >= 5 && mediaCount / total >= 0.25) return badgeByKey("tukang-pap");
  if (total >= 5 && sundayCount / total >= 0.35) return badgeByKey("pejuang-deadline");
  if (isSafeThisWeek) return badgeByKey("warga-teladan");
  return badgeByKey("warga-santai");
}
