import Link from "next/link";
import { checkShifts } from "@/lib/rules";
import { MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import { href, t, type Lang } from "@/lib/i18n";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { Shell } from "../Shell";
import { Calendar, Camera } from "../Icons";
import { ShiftCard } from "../ShiftCard";
import { LoadSampleButton } from "../LoadSampleButton";

const MAYA_FEATURED_DAY = "2027-01-12"; // Tuesday: 4 PM – 11:30 PM on a school night

export function HomePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const result = checkShifts(MAYA_PROFILE, MAYA_SHIFTS);
  const featured = result.shifts.find((s) => s.shift.date === MAYA_FEATURED_DAY) ?? result.shifts[0];
  const s = result.summary;
  return (
    <Shell lang={lang} path="/">
      <div className="wrap">
        <section className="hero" aria-labelledby="claim">
          <div>
            <p className="kicker">{d.home.kicker}</p>
            <h1 id="claim" className="claim">
              {d.home.claimA}
              <mark>{d.home.claimB}</mark>
            </h1>
            <p className="sub">{d.home.sub}</p>
            <div className="ctas">
              <Link className="btn btn-ink" href={href(lang, "/paystub")}><Camera />{d.home.ctaPaystub}</Link>
              <Link className="btn btn-white" href={href(lang, "/shifts")}><Calendar />{d.home.ctaShifts}</Link>
            </div>
            <p className="trust">{d.home.trust.map((x) => <span key={x}>{x}</span>)}</p>
          </div>
          <div className="phone-wrap" aria-hidden="true" inert>
            <div className="phone">
              <p className="ph-head">{d.shifts.mayaTitle}</p>
              <p className="ph-sum">{d.shifts.summary(s.may_break, s.ok, s.cant_tell)}</p>
              <ShiftCard sv={featured} lang={lang} />
            </div>
          </div>
        </section>

        <section className="stat" aria-label="Child labor numbers">
          <p className="num tnum">{fmtInt(NUMBERS.N1_minors_fy2025, lang)}</p>
          <div>
            <p>{d.home.statText}.</p>
            <p className="src">{d.home.statSrc}. <a className="link" href="https://www.dol.gov/agencies/whd/data/charts/child-labor" target="_blank" rel="noopener noreferrer">{d.home.statLink}</a></p>
          </div>
          <p className="extra tnum">
            {fmtInt(NUMBERS.N2_cases_fy2025, lang)} {d.home.statCases}
            <span>{d.home.statCasesYear}</span>
          </p>
        </section>

        <section className="s split">
          <div className="stack-12">
            <h2 className="sec-title">{d.home.realWeek}</h2>
            <p>{d.home.realWeekText}</p>
            <p><span className="sample">{d.sampleTag}</span></p>
            <LoadSampleButton lang={lang} label={d.home.tryMaya} to="/shifts" />
          </div>
          <ShiftCard sv={featured} lang={lang} open />
        </section>

        <section className="s" aria-labelledby="how">
          <h2 id="how" className="sec-title">{d.home.howTitle}</h2>
          <ol className="steps" style={{ listStyle: "none", padding: 0 }}>
            {d.home.steps.map(([b, x], i) => (
              <li className="step" key={b}>
                <span className="n" aria-hidden="true">{i + 1}</span>
                <span><b>{b}</b>{x}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="s split">
          <div className="tint stack">
            <h2 className="h2">{d.home.yoursTitle}</h2>
            <p>{d.home.yoursText}</p>
          </div>
          <div className="ink-block stack">
            <p><b>{d.home.parents}</b> {d.home.parentsText}</p>
            <p className="small"><Link href={href(lang, "/method")}>{d.nav.how} →</Link></p>
          </div>
        </section>
        <p className="small muted" style={{ marginTop: 24 }}>{d.home.adults}</p>
      </div>
    </Shell>
  );
}
