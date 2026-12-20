import type { Lang } from "@/lib/i18n";

export interface Wilson {
  k: number;
  n: number;
  lo?: number;
  hi?: number;
}

export interface Side {
  tp: number;
  fp: number;
  fn: number;
  precision: Wilson;
  recall: Wilson;
}

const comma = (s: string, lang: Lang): string => (lang === "en" ? s : s.replace(".", ","));

/** One decimal, never rounded up to a whole number, so "70.5%" never becomes "71%". */
export const pct = (k: number, n: number, lang: Lang): string =>
  n === 0 ? "—" : `${comma(((100 * k) / n).toFixed(1), lang)}%`;

/** A fraction (0..1) as a whole-number percent, for the "range" shown beside a result. */
export const rangePct = (x: number, lang: Lang): string => comma((100 * x).toFixed(0), lang);

/** "129 of 131 (98.5%, range 95–100%)" */
export function withRange(w: Wilson, lang: Lang): string {
  const en = lang === "en";
  const base = `${w.k} ${en ? "of" : "de"} ${w.n} (${pct(w.k, w.n, lang)}`;
  if (w.lo === undefined || w.hi === undefined) return `${base})`;
  return `${base}, ${en ? "range" : "rango"} ${rangePct(w.lo, lang)}–${rangePct(w.hi, lang)}%)`;
}
