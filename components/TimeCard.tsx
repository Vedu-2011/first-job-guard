import Link from "next/link";
import type { CSSProperties } from "react";
import type { ShiftResult } from "@/lib/rules";
import { addDays } from "@/lib/rules/time";
import { fmtClock, fmtDate, fmtHours } from "@/lib/rules/format";
import { href, t, type Lang } from "@/lib/i18n";
import { VerdictIcon } from "./Icons";

const DAY_SHORT = { en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], es: ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"] };

/** A punch-clock time card for one week, printed from the real rules result. Late punches print red and get stamped. */
export function TimeCard({ result, lang, name, age, job }: { result: ShiftResult; lang: Lang; name: string; age: string; job: string }) {
  const d = t(lang);
  const tc = d.home.tc;
  const week = result.weeks[0];
  const s = result.summary;
  const rows = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(week.week_start, i);
    return { i, date, sv: result.shifts.find((x) => x.shift.date === date) };
  });
  const total = `${fmtHours(week.hours)}${week.unknown ? "+" : ""}`;
  let stampN = 0;
  return (
    <figure className="tc" aria-labelledby="tc-title">
      <div className="tc-top">
        <p id="tc-title" className="tc-title">{tc.title}</p>
        <span className="sample">{d.sampleTag}</span>
      </div>
      <div className="tc-meta">
        <div><small>{tc.name}</small><b>{name}</b></div>
        <div><small>{tc.age}</small><b className="tnum">{age}</b></div>
        <div><small>{tc.job}</small><b>{job}</b></div>
        <div><small>{tc.week}</small><b>{fmtDate(week.week_start, lang)}</b></div>
      </div>
      <table className="tc-grid">
        <thead>
          <tr>
            <th scope="col">{tc.day}</th>
            <th scope="col">{tc.in}</th>
            <th scope="col">{tc.out}</th>
            <th scope="col" className="hrs">{tc.hours}</th>
            <th scope="col"><span className="sr-only">{d.shifts.overall}</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ i, date, sv }) => {
            const style = { "--i": i } as CSSProperties;
            if (!sv) {
              return (
                <tr key={date} className="off" style={style}>
                  <td className="day">{DAY_SHORT[lang][i]}</td>
                  <td className="punch" colSpan={3}>{tc.off}</td>
                  <td className="mark" />
                </tr>
              );
            }
            const end = sv.span.endMin === null ? "?" : fmtClock(sv.span.endMin, lang);
            const hrs = sv.span.workedMin === null ? "?" : fmtHours(sv.span.workedMin / 60);
            const late = sv.verdict === "may_break";
            const markStyle = late ? ({ "--i": stampN++ } as CSSProperties) : undefined;
            return (
              <tr key={date} style={style}>
                <td className="day">{DAY_SHORT[lang][i]}</td>
                <td className="punch">{fmtClock(sv.span.startMin, lang)}</td>
                <td className={`punch ${late ? "late" : sv.span.endMin === null ? "unk" : ""}`}>{end}</td>
                <td className="punch hrs">{hrs}</td>
                <td className="mark">
                  <span className={`stamp stamp-${late ? "flag" : sv.verdict === "ok" ? "ok" : "unsure"}`} style={markStyle} title={d.verdict[sv.verdict]}>
                    <VerdictIcon v={sv.verdict} />
                    <span className="sr-only">{d.verdict[sv.verdict]}</span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="tc-total">
        <p>
          <small className="label-caps muted">{tc.total}</small>
          <b className="tnum">{week.limit === null ? `${total} h` : d.shifts.weekOf(total, String(week.limit))}</b>
        </p>
        <span className={`stamp stamp-big stamp-${week.verdict === "may_break" ? "flag" : week.verdict === "ok" ? "ok" : "unsure"}`} style={{ "--i": stampN } as CSSProperties}>
          {d.verdict[week.verdict]}
        </span>
      </div>
      <figcaption className="tc-foot">
        <span>{d.shifts.summary(s.may_break, s.ok, s.cant_tell)}</span>
        <Link href={href(lang, "/method")}>{tc.how}</Link>
      </figcaption>
    </figure>
  );
}
