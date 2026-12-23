"use client";
import { crossesNewYear } from "@/lib/schema/readDate";
import { t, type Lang } from "@/lib/i18n";

/** Asks once for the year when the photo printed dates without one. The app never guesses it. */
export function YearAsk({ lang, dates, year, onYear }: { lang: Lang; dates: (string | null)[]; year: string; onYear: (y: string) => void }) {
  const c = t(lang).camera;
  return (
    <div className="field" style={{ maxWidth: 420 }}>
      <label htmlFor="photo-year">{c.yearLabel}</label>
      <input id="photo-year" className={`input${/^20\d{2}$/.test(year) ? "" : " unsure"}`} type="text" inputMode="numeric" maxLength={4} autoComplete="off"
        value={year} aria-describedby="photo-year-h" onChange={(e) => onYear(e.target.value.replace(/\D/g, ""))} />
      <p id="photo-year-h" className="small">{crossesNewYear(dates) ? c.yearHintNewYear : c.yearHint}</p>
    </div>
  );
}
