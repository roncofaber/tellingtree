export type DatePrecision = "day" | "month" | "year";

/** Precision to use for a date, including records that never stored one. */
export function effectivePrecision(date: string, qualifier: string | null, precision: DatePrecision | null): DatePrecision {
  if (precision) return precision;
  const approximate = !!qualifier && qualifier !== "exact";
  return approximate && date.endsWith("-01-01") ? "year" : "day";
}

/** Value of a FlexDateInput. An empty date means none was entered. */
export interface FlexDate { date: string; precision: DatePrecision }

export const NO_DATE: FlexDate = { date: "", precision: "day" };

export function toFlexDate(date: string | null, precision: DatePrecision | null): FlexDate {
  return date ? { date, precision: precision ?? "day" } : NO_DATE;
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400], ["hour", 3_600], ["minute", 60],
];

/** "5 minutes ago", "yesterday"; a plain date once it is more than 30 days ago. */
export function formatRelativeTime(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds > 30 * 86_400) return new Date(iso).toLocaleDateString();
  const [unit, size] = RELATIVE_UNITS.find(([, s]) => seconds >= s) ?? ["second", Infinity];
  return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-Math.floor(seconds / size), unit);
}

const PREFIXES: Record<string, string> = {
  about: "circa ", before: "before ", after: "after ", estimated: "est. ", calculated: "calc. ",
};

/**
 * Format a flexible genealogy date for display.
 *
 * @param date       ISO date string (primary / start date)
 * @param qualifier  "exact" | "about" | "before" | "after" | "between" | "estimated" | "calculated" | null
 * @param date2      ISO date string (end of range, only for "between")
 * @param original   Raw original string (used as last-resort fallback)
 * @param precision  How much of `date` is known
 * @param precision2 How much of `date2` is known
 */
export function formatFlexDate(
  date: string | null,
  qualifier: string | null,
  date2: string | null = null,
  original: string | null = null,
  precision: DatePrecision | null = null,
  precision2: DatePrecision | null = null,
): string | null {
  if (!date) return original;

  const format = (iso: string, known: DatePrecision | null) => {
    const shown = effectivePrecision(iso, qualifier, known);
    const [y, m, d] = iso.split("-").map(Number);
    if (shown === "year") return String(y);
    const value = new Date(y, m - 1, d);
    value.setFullYear(y); // the constructor reads years 0-99 as 1900-1999
    return value.toLocaleDateString(undefined, {
      year: "numeric", month: "long", ...(shown === "day" && { day: "numeric" }),
    });
  };

  const start = format(date, precision);
  if (qualifier === "between") return date2 ? `${start} – ${format(date2, precision2)}` : `from ${start}`;
  return (PREFIXES[qualifier ?? ""] ?? "") + start;
}

/** An exact date, or two when an event lasted longer. */
export function formatDateRange(start: string, end: string | null): string {
  return [start, end].map(date => formatFlexDate(date, null)).filter(Boolean).join(" – ");
}
