import Link from "next/link";
import { checkShifts } from "@/lib/rules";
import { fmtHours } from "@/lib/rules/format";
import { buildDraft } from "@/lib/drafts";
import { MAYA_NAME, MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import { href, t, type Lang } from "@/lib/i18n";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { Shell } from "../Shell";
import { Calendar, Mark } from "../Icons";
import { ShiftCard } from "../ShiftCard";
import { TimeCard } from "../TimeCard";
import { LoadSampleButton } from "../LoadSampleButton";
import { ClockStage } from "../ClockStage";
import { HomeMotion } from "../HomeMotion";
import { Magnetic } from "../Magnetic";

const MAYA_FEATURED_DAY = "2027-01-12"; // Tuesday: 4 PM – 11:30 PM on a school night
const MAYA_AGE = "15"; // lib/sample/maya.ts: "Maya, 15, cashier"

export function HomePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const result = checkShifts(MAYA_PROFILE, MAYA_SHIFTS);
  const featured = result.shifts.find((s) => s.shift.date === MAYA_FEATURED_DAY) ?? result.shifts[0];
  const week = result.weeks[0];
  const hours = fmtHours(week.hours);
  const draft = buildDraft("manager", "friendly", lang, { profile: MAYA_PROFILE, findings: result.findings, owed: 0 });
  const verdictClass = week.verdict === "may_break" ? "flag" : week.verdict === "ok" ? "ok" : "unsure";
  const panels = [
    <TimeCard key="tc" result={result} lang={lang} name={MAYA_NAME} age={MAYA_AGE} job={d.tasks.cashier} />,
    <ShiftCard key="sc" sv={featured} lang={lang} open />,
    <figure key="dr" className="draft-card">
      <div className="tc-top">
        <p className="tc-title">{d.home.r2.draftTitle}</p>
      </div>
      <pre className="draft-text" lang={lang}>{draft}</pre>
    </figure>,
  ];

  return (
    <Shell lang={lang} path="/">
      <HomeMotion lang={lang} />
      <div className="preload" aria-hidden="true"><span className="logo-chip"><Mark /></span><span>{d.app}</span></div>
      <section className="hero" aria-labelledby="claim">
        <div className="wrap-wide hero-in">
          <h1 id="claim" className="claim" data-intro="lines">
            <span className="claim-a">{d.home.claimA.trim()}</span>{" "}
            <span className="claim-b">{d.home.claimB}</span>
          </h1>
          <div className="hero-row">
            <div className="hero-copy">
              <p className="sub" data-intro="words">{d.home.r2.sub}</p>
              <div className="ctas" data-intro="rise">
                <Magnetic>
                  <Link className="btn btn-ink btn-xl" href={href(lang, "/shifts")}><Calendar />{d.home.ctaShifts}</Link>
                </Magnetic>
              </div>
            </div>
            <div className="hero-result" data-intro="rise">
              <p className="hr-label"><span>{d.home.tc.total}</span><span className="sample">{d.sampleTag}</span></p>
              <p className="hr-num tnum">
                <span className="sr-only">{week.limit === null ? `${hours}${week.unknown ? "+" : ""} h` : d.shifts.weekOf(`${hours}${week.unknown ? "+" : ""}`, String(week.limit))}</span>
                <span aria-hidden="true">
                  <span data-count={week.hours} data-decimals={Number.isInteger(week.hours) ? 0 : 1}>{hours}</span>
                  {week.unknown ? <span className="hr-plus">+</span> : ""}<small> h</small>
                </span>
              </p>
              {week.limit !== null && <p className="hr-of" aria-hidden="true">{d.home.r2.ofLimit(String(week.limit))}</p>}
              <p className="holes" aria-hidden="true" data-intro="holes">
                {result.shifts.map((sv) => <span key={sv.shift.date} className={`hole hole-${sv.verdict}`} />)}
              </p>
              <span className={`verdict-hero verdict-${verdictClass}`} data-intro="verdict">{d.verdict[week.verdict]}</span>
            </div>
            <div className="clock-slot" data-intro="clock"><ClockStage /></div>
          </div>
        </div>
      </section>

      <section className="how" aria-labelledby="how-title" data-how data-dark>
        <div className="wrap-wide how-in">
          <div className="how-head">
            <h2 id="how-title" className="how-title" data-reveal="lines">{d.home.r2.howTitle}</h2>
          </div>
          <div className="how-grid">
            {d.home.steps.map(([title, text], i) => (
              <div className="how-step" key={title} data-step={i}>
                <div className="how-text">
                  <h3 className="how-h" data-fill>{title}</h3>
                  <p>{text}</p>
                </div>
                <div className="how-panel" data-panel={i}><div className="tilt" data-tilt>{panels[i]}</div></div>
              </div>
            ))}
          </div>
          <div className="how-cta">
            <LoadSampleButton lang={lang} label={d.home.tryMaya} to="/shifts" variant="btn-vest" />
          </div>
        </div>
      </section>

      <section className="stat stat-r2" aria-label="Child labor numbers" data-stat data-dark>
        <div className="wrap-wide stat-grid">
          <p className="num tnum">
            <span className="sr-only">{fmtInt(NUMBERS.N1_minors_fy2025, lang)}</span>
            <span aria-hidden="true" data-count-scroll={NUMBERS.N1_minors_fy2025}>{fmtInt(NUMBERS.N1_minors_fy2025, lang)}</span>
          </p>
          <div>
            <p className="stat-text" data-reveal="lines">{d.home.statText}.</p>
            <p className="src">{d.home.statSrc}. <a className="link" href="https://www.dol.gov/agencies/whd/data/charts/child-labor" target="_blank" rel="noopener noreferrer">{d.home.statLink}</a></p>
          </div>
        </div>
      </section>

      <section className="big-s big-yours" aria-labelledby="yours-title">
        <div className="wrap-wide">
          <h2 id="yours-title" className="big-h" data-reveal="lines">{d.home.yoursTitle}</h2>
          <p className="big-p big-p-end">{d.home.yoursText}</p>
        </div>
      </section>
      <section className="big-s big-parents" aria-labelledby="parents-title">
        <div className="wrap-wide">
          <h2 id="parents-title" className="big-h" data-reveal="lines">{d.home.parents.replace(/:$/, "")}</h2>
          <div className="big-side">
          <p className="big-p">{d.home.parentsText.charAt(0).toUpperCase() + d.home.parentsText.slice(1)}</p>
          <p className="big-links"><Link className="text-link" href={href(lang, "/method")}>{d.nav.how}</Link></p>
          <p className="small big-adults">{d.home.adults}</p>
          <p className="big-cta"><Link className="btn btn-ink btn-xl" href={href(lang, "/shifts")}><Calendar />{d.home.ctaShifts}</Link></p>
          </div>
        </div>
      </section>
    </Shell>
  );
}
