export const RANGE_COOKIE = "sales360_range";

export const RANGE_PRESETS = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
  { id: "month", label: "This month" },
  { id: "quarter", label: "This quarter" },
  { id: "year", label: "This year" },
  { id: "all", label: "All time" },
] as const;

export type RangePresetId = (typeof RANGE_PRESETS)[number]["id"];

export type DateRange = {
  id: string;
  label: string;
  from?: string;
  to?: string;
};

const DAY = 24 * 60 * 60 * 1000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  return { year: value("year"), month: value("month"), day: value("day"), hour: value("hour") % 24, minute: value("minute"), second: value("second") };
}

function zonedMidnight(year: number, month: number, day: number, timeZone: string) {
  const guess = Date.UTC(year, month - 1, day, 0, 0, 0);
  const seen = zonedParts(new Date(guess), timeZone);
  const seenUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute, seen.second);
  return new Date(guess - (seenUtc - guess));
}

function shiftDays(year: number, month: number, day: number, days: number) {
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
}

function preset(id: RangePresetId, now: Date, timeZone: string): DateRange {
  const label = RANGE_PRESETS.find((item) => item.id === id)?.label ?? "Last 30 days";
  if (id === "all") return { id, label };
  if (id === "7d" || id === "30d" || id === "90d") {
    const days = id === "7d" ? 7 : id === "90d" ? 90 : 30;
    return { id, label, from: new Date(now.getTime() - days * DAY).toISOString(), to: now.toISOString() };
  }
  const today = zonedParts(now, timeZone);
  const start = id === "year"
    ? { year: today.year, month: 1, day: 1 }
    : id === "quarter"
      ? { year: today.year, month: Math.floor((today.month - 1) / 3) * 3 + 1, day: 1 }
      : id === "month"
        ? { year: today.year, month: today.month, day: 1 }
        : { year: today.year, month: today.month, day: today.day };
  const end = id === "year"
    ? { year: today.year + 1, month: 1, day: 1 }
    : id === "quarter"
      ? shiftDays(start.year, start.month + 3, 1, 0)
      : id === "month"
        ? shiftDays(start.year, start.month + 1, 1, 0)
        : shiftDays(start.year, start.month, start.day, 1);
  return {
    id,
    label,
    from: zonedMidnight(start.year, start.month, start.day, timeZone).toISOString(),
    to: zonedMidnight(end.year, end.month, end.day, timeZone).toISOString(),
  };
}

export function resolveRange(raw: string | undefined, now: Date, timeZone = "UTC"): DateRange {
  const value = decodeURIComponent(raw ?? "").trim();
  if (value.startsWith("custom:")) {
    const [, fromDay, toDay] = value.split(":");
    if (fromDay && toDay && DATE.test(fromDay) && DATE.test(toDay) && fromDay <= toDay) {
      const [fromYear, fromMonth, fromDate] = fromDay.split("-").map(Number);
      const [toYear, toMonth, toDate] = toDay.split("-").map(Number);
      const end = shiftDays(toYear, toMonth, toDate, 1);
      return {
        id: "custom",
        label: `${fromDay} – ${toDay}`,
        from: zonedMidnight(fromYear, fromMonth, fromDate, timeZone).toISOString(),
        to: zonedMidnight(end.year, end.month, end.day, timeZone).toISOString(),
      };
    }
  }
  const known = RANGE_PRESETS.find((item) => item.id === value);
  return preset(known?.id ?? "30d", now, timeZone);
}
