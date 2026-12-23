/**
 * Dates from a photo. Many schedules print "March 5" with no year. The reader keeps the month and day ("03-05") and the person adds
 * the year; the year is never guessed (job 620).
 */
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEARLESS = /^(?:--|[x?y0]{4}-)?(\d{2})-(\d{2})$/i;

function real(y: number, m: number, d: number): boolean {
  const x = new Date(Date.UTC(y, m - 1, d));
  return x.getUTCMonth() === m - 1 && x.getUTCDate() === d;
}

/** "2027-03-05" → itself, "03-05" / "--03-05" / "XXXX-03-05" → "03-05", anything else → null. */
export function readDate(v: string | null): string | null {
  const s = v?.trim() ?? "";
  const part = YEARLESS.exec(s);
  // 2024 is a leap year, so February 29 is kept until the year is known.
  if (part) return real(2024, Number(part[1]), Number(part[2])) ? `${part[1]}-${part[2]}` : null;
  const full = DAY.exec(s);
  return full && Number(full[1]) >= 1900 && real(Number(full[1]), Number(full[2]), Number(full[3])) ? s : null;
}

export const isYearless = (v: string | null): v is string => v !== null && /^\d{2}-\d{2}$/.test(v);

/** One photo can run from December into January. Then the year the person types is December's, and January gets the next one. */
export function crossesNewYear(dates: (string | null)[]): boolean {
  const months = dates.filter(isYearless).map((d) => Number(d.slice(0, 2)));
  return months.includes(12) && months.includes(1) && months.every((m) => m >= 11 || m <= 2);
}

/** "03-05" + "2027" → "2027-03-05". null while the year isn't four digits, or when the day doesn't exist that year (February 29). */
export function withYear(md: string, year: string, all: (string | null)[] = [md]): string | null {
  if (!/^20\d{2}$/.test(year)) return null;
  const [m, d] = md.split("-").map(Number);
  const y = Number(year) + (crossesNewYear(all) && m <= 2 ? 1 : 0);
  return real(y, m, d) ? `${y}-${md}` : null;
}

/** "03-05" → "March 5" / "5 de marzo". */
export function monthDayText(md: string, lang: "en" | "es"): string {
  const [m, d] = md.split("-").map(Number);
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(2024, m - 1, d)));
}
