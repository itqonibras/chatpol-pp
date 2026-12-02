export const CHATPOL_TIME_ZONE = "Asia/Jakarta";
export const WEEKLY_MINIMUM = 10;

const WIB_OFFSET_MS = 7 * 60 * 60 * 1_000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1_000;

export type WeeklyPeriod = {
  key: string;
  start: Date;
  endExclusive: Date;
  endInclusive: Date;
};

export function weeklyPeriodAt(instant: Date): WeeklyPeriod {
  const local = new Date(instant.getTime() + WIB_OFFSET_MS);
  const isoDay = local.getUTCDay() || 7;
  const localMonday = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - isoDay + 1);
  const start = new Date(localMonday - WIB_OFFSET_MS);
  const endExclusive = new Date(start.getTime() + WEEK_MS);
  return {
    key: new Date(start.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10),
    start,
    endExclusive,
    endInclusive: new Date(endExclusive.getTime() - 1),
  };
}

export function previousWeeklyPeriod(instant: Date): WeeklyPeriod {
  return weeklyPeriodAt(new Date(weeklyPeriodAt(instant).start.getTime() - 1));
}

export function rollingLast7Days(instant: Date): WeeklyPeriod {
  const start = new Date(instant.getTime() - WEEK_MS);
  return {
    key: "rolling-7d",
    start,
    endExclusive: instant,
    endInclusive: new Date(instant.getTime() - 1),
  };
}

export function nextFullPeriodStart(firstKnownAt: Date): Date {
  const period = weeklyPeriodAt(firstKnownAt);
  return firstKnownAt.getTime() === period.start.getTime() ? period.start : period.endExclusive;
}

export function isEnforcedPeriod(period: WeeklyPeriod, enforcementStartsAt: Date | string | null): boolean {
  return Boolean(enforcementStartsAt) && period.start.getTime() >= new Date(enforcementStartsAt!).getTime();
}

export function complianceStatus(count: number, eligible: boolean, minimum = WEEKLY_MINIMUM) {
  if (!eligible) return "exempt" as const;
  return count >= minimum ? "safe" as const : "pending" as const;
}

const date = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: CHATPOL_TIME_ZONE });
const dateTime = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: CHATPOL_TIME_ZONE });

export function formatPeriod(period: WeeklyPeriod) {
  const startParts = date.formatToParts(period.start);
  const endParts = date.formatToParts(period.endInclusive);
  const get = (parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const startDay = get(startParts, "day");
  const startMonth = get(startParts, "month");
  const startYear = get(startParts, "year");
  const endDay = get(endParts, "day");
  const endMonth = get(endParts, "month");
  const endYear = get(endParts, "year");

  if (startMonth === endMonth && startYear === endYear) {
    return `${startDay}-${endDay} ${endMonth} ${endYear}`;
  }
  if (startYear === endYear) {
    return `${startDay} ${startMonth} - ${endDay} ${endMonth} ${endYear}`;
  }
  return `${startDay} ${startMonth} ${startYear} - ${endDay} ${endMonth} ${endYear}`;
}

export function formatDataTimestamp(value: Date) {
  return `${dateTime.format(value).replace(" pukul ", " ").replace(", ", " ")} WIB`;
}

export function remainingLabel(now: Date, endExclusive: Date) {
  const milliseconds = Math.max(0, endExclusive.getTime() - now.getTime());
  const hours = Math.floor(milliseconds / 3_600_000);
  const days = Math.floor(hours / 24);
  return `${days} hari ${hours % 24} jam`;
}
