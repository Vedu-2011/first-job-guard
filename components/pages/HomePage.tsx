import Link from "next/link";
import type { CSSProperties } from "react";
import { checkShifts } from "@/lib/rules";
import { MAYA_NAME, MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import { href, t, type Lang } from "@/lib/i18n";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { Shell } from "../Shell";
import { Calendar } from "../Icons";
import { ShiftCard } from "../ShiftCard";
import { TimeCard } from "../TimeCard";
import { LoadSampleButton } from "../LoadSampleButton";

const MAYA_FEATURED_DAY = "2027-01-12"; // Tuesday: 4 PM – 11:30 PM on a school night
const MAYA_AGE = "15"; // lib/sample/maya.ts: "Maya, 15, cashier"
const reveal = (i: number) => ({ "--i": i }) as CSSProperties;

export function HomePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const result = checkShifts(MAYA_PROFILE, MAYA_SHIFTS);
  const featured = result.shifts.find((s) => s.shift.date === MAYA_FEATURED_DAY) ?? result.shifts[0];
  return (
    <Shell lang={lang} path="/">
      <section className="hero" aria-labelledby="claim">
        <div className="wrap hero-grid">
          <div>
            <h1 id="claim" className="claim reveal" style={reveal(0)}>
              {d.home.claimA}
              <mark>{d.home.claimB}</mark>
            </h1>
            <p className="sub reveal" style={reveal(1)}>{d.home.sub}</p>
            <div className="ctas reveal" style={reveal(2)}>
              <Link className="btn btn-ink" href={href(lang, "/shifts")}><Calendar />{d.home.ctaShifts}</Link>
              <Link className="text-link" href={href(lang, "/paystub")}>{d.home.orPaystub}</Link>
            </div>
            <p className="trust reveal" style={reveal(3)}>{d.home.trust.map((x) => <span key={x}>{x}</span>)}</p>
          </div>
          <TimeCard result={result} lang={lang} name={MAYA_NAME} age={MAYA_AGE} job={d.tasks.cashier} />
        </div>
      </section>

      <section className="stat" aria-label="Child labor numbers">
        <div className="wrap stat-grid">
          <p className="num tnum">{fmtInt(NUMBERS.N1_minors_fy2025, lang)}</p>
          <div>
            <p>{d.home.statText}.</p>
            <p className="src">{d.home.statSrc}. <a className="link" href="https://www.dol.gov/agencies/whd/data/charts/child-labor" target="_blank" rel="noopener noreferrer">{d.home.statLink}</a></p>
          </div>
          <p className="extra tnum">
            {fmtInt(NUMBERS.N2_cases_fy2025, lang)} {d.home.statCases}
            <span>{d.home.statCasesYear}</span>
          </p>
        </div>
      </section>

      <div className="wrap">
        <section className="s split">
          <div className="stack-12">
            <h2 className="sec-title">{d.home.realWeek}</h2>
            <p>{d.home.realWeekText}</p>
            <div><LoadSampleButton lang={lang} label={d.home.tryMaya} to="/shifts" variant="btn-vest btn-sm" /></div>
          </div>
          <ShiftCard sv={featured} lang={lang} open />
        </section>

        <section className="s plain-2">
          <div className="stack">
            <h2 className="h2">{d.home.yoursTitle}</h2>
            <p>{d.home.yoursText}</p>
          </div>
          <div className="stack">
            <h2 className="h2">{d.home.parents.replace(/:$/, "")}</h2>
            <p>{d.home.parentsText.charAt(0).toUpperCase() + d.home.parentsText.slice(1)}</p>
            <p className="small"><Link href={href(lang, "/method")}>{d.nav.how} →</Link></p>
          </div>
        </section>
        <p className="small muted" style={{ marginTop: 32 }}>{d.home.adults}</p>
      </div>
    </Shell>
  );
}
