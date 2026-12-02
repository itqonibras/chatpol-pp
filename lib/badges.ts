import { db, hasDatabase } from "@/lib/db";

export type UserBadge = {
  title: string;
  accentColor: string;
  pedestalBg: string;
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1_000;

export async function getUserBadge(
  scopeHash: string,
  userHash: string,
  isSafeThisWeek: boolean,
): Promise<UserBadge> {
  if (!hasDatabase()) {
    return isSafeThisWeek
      ? { title: "Warga Teladan", accentColor: "#E0B45A", pedestalBg: "#4a3414" }
      : { title: "Warga Santai", accentColor: "#C8CDD3", pedestalBg: "#26141b" };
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

  if (isTop1) {
    return { title: "Raja Panggung", accentColor: "#E0B45A", pedestalBg: "#4a3414" };
  }
  if (violations >= 2) {
    return { title: "Langganan Sidang", accentColor: "#E89B6C", pedestalBg: "#3d1b18" };
  }
  if (total <= 3) {
    return { title: "Hantu Grup", accentColor: "#C8CDD3", pedestalBg: "#22141a" };
  }
  if (total >= 5 && nightCount / total >= 0.3) {
    return { title: "Kalong", accentColor: "#E0B45A", pedestalBg: "#2c1622" };
  }
  if (total >= 5 && morningCount / total >= 0.35) {
    return { title: "Anak Pagi", accentColor: "#E0B45A", pedestalBg: "#3b2816" };
  }
  if (total >= 5 && stickerCount / total >= 0.35) {
    return { title: "Kolektor Stiker", accentColor: "#CD8B5A", pedestalBg: "#361a18" };
  }
  if (total >= 5 && mediaCount / total >= 0.25) {
    return { title: "Tukang Pap", accentColor: "#CD8B5A", pedestalBg: "#331720" };
  }
  if (total >= 5 && sundayCount / total >= 0.35) {
    return { title: "Pejuang Deadline", accentColor: "#E89B6C", pedestalBg: "#381c16" };
  }
  if (isSafeThisWeek) {
    return { title: "Warga Teladan", accentColor: "#7CC99A", pedestalBg: "#1d2b22" };
  }
  return { title: "Warga Santai", accentColor: "#C8CDD3", pedestalBg: "#26141b" };
}
