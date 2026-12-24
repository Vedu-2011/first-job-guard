/** Plain-words formatting for findings (EN + ES). */

export type Lang = "en" | "es";

const DAYS = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], es: ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"] };
const MONTHS = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
};

export function fmtDate(date: string, lang: Lang = "en"): string {
  const [y, m, d] = date.split("-").map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return lang === "en" ? `${DAYS.en[w]}, ${MONTHS.en[m - 1]} ${d}` : `${DAYS.es[w]} ${d} de ${MONTHS.es[m - 1]}`;
}

/** Minutes after midnight (may be > 1440) → "7:00 PM" / "7:00 p. m.". */
export function fmtClock(min: number, lang: Lang = "en"): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const half = lang === "es" ? (h < 12 ? "a. m." : "p. m.") : h < 12 ? "AM" : "PM";
  return `${h12}:${mm} ${half}`;
}

/** Spanish time with its article, for "a …", "hasta …", "desde …": "la 1:00 a. m.", "las 7:00 p. m.".
 * It already ends in a period, so a sentence that ends with it needs no second one. */
export function clockEs(min: number): string {
  const time = fmtClock(min, "es");
  return `${time.startsWith("1:") ? "la" : "las"} ${time}`;
}

export function fmtHours(h: number): string {
  const r = Math.round(h * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0$/, "");
}

export function fmtMoney(n: number): string {
  return `$${(Math.round(n * 100) / 100).toFixed(2)}`;
}
