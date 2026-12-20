import type { ShiftVerdict, WeekTotal } from "@/lib/rules";
import { addDays } from "@/lib/rules/time";
import { fmtHours } from "@/lib/rules/format";
import { t, type Lang } from "@/lib/i18n";
import { worstOf } from "@/lib/rules";
import { VerdictChip } from "./VerdictChip";

const DAY_LETTERS = { en: ["M", "T", "W", "T", "F", "S", "S"], es: ["L", "M", "X", "J", "V", "S", "D"] };
const MAX_DAY_HOURS = 10;

/** Mon–Sun bars plus the weekly total against the limit. */
export function WeekStrip({ week, shifts, lang }: { week: WeekTotal; shifts: ShiftVerdict[]; lang: Lang }) {
  const d = t(lang);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(week.week_start, i);
    const mine = shifts.filter((s) => s.shift.date === date);
    // Time shared by two overlapping shifts is drawn once (counted_min), not twice.
    const hrs = mine.reduce((a, s) => a + (s.counted_min ?? s.span.workedMin ?? 0) / 60, 0);
    const unknown = mine.some((s) => s.span.workedMin === null);
    return { date, hrs, unknown, v: mine.length ? worstOf(mine.map((s) => s.verdict)) : "ok" };
  });
  const total = `${fmtHours(week.hours)}${week.unknown ? "+" : ""}`;
  const label = week.limit === null ? `${total} h` : d.shifts.weekOf(total, String(week.limit));
  return (
    <div className="card stack-12">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <p><span className="label muted">{d.shifts.weekHours}</span><br /><strong className="h2 tnum">{label}</strong></p>
        <VerdictChip v={worstOf([week.verdict, ...days.map((x) => x.v)])} lang={lang} />
      </div>
      <div className="week" role="img" aria-label={`${d.shifts.weekHours}: ${label}`}>
        {days.map((x, i) => (
          <div className="col" key={x.date}>
            <div
              className={`b ${x.v === "may_break" ? "flag" : x.unknown || x.v === "cant_tell" ? "unsure" : ""}`}
              style={{ height: `${Math.min(100, (Math.max(x.hrs, x.unknown ? 2 : 0) / MAX_DAY_HOURS) * 100)}%`, opacity: x.hrs || x.unknown ? 1 : 0.15 }}
            />
            <span className="lbl" aria-hidden="true">{DAY_LETTERS[lang][i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
