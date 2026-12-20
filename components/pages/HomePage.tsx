import Link from "next/link";
import { checkShifts } from "@/lib/rules";
import { fmtHours } from "@/lib/rules/format";
import { buildDraft } from "@/lib/drafts";
import { MAYA_NAME, MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import { href, t, type Lang } from "@/lib/i18n";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { Shell } from "../Shell";
import { Calendar } from "../Icons";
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
        <span className="sample">{d.sampleTag}</span>
      </div>
      <pre className="draft-text" lang={lang}>{draft}</pre>
    </figure>,
  ];

  return (
    <Shell lang={lang} path="/">
      <HomeMotion lang={lang} />
      <section className="hero" aria-labelledby="claim">
        <div className="wrap-wide hero-in">
          <h1 id="claim" className="claim" data-intro="lines">
            <span className="claim-a">{d.home.claimA.trim()}</span>{" "}
            <mark className="claim-b">{d.home.claimB}</mark>
          </h1>
          <div className="hero-row">
            <div className="hero-copy">
              <p className="sub" data-intro="words">{d.home.sub}</p>
              <div className="ctas" data-intro="rise">
                <Magnetic>
                  <Link className="btn btn-ink btn-xl" href={href(lang, "/shifts")}><Calendar />{d.home.ctaShifts}</Link>
                </Magnetic>
                <Link className="text-link" href={href(lang, "/paystub")}>{d.home.orPaystub}</Link>
              </div>
              <p className="trust" data-intro="rise">{d.home.trust.map((x) => <span key={x}>{x}</span>)}</p>
            </div>
            <div className="hero-result" data-intro="rise">
              <p className="hr-label"><span>{d.home.tc.total}</span><span className="sample">{d.sampleTag}</span></p>
              <p className="hr-num tnum">
                <span className="sr-only">{week.limit === null ? `${hours}${week.unknown ? "+" : ""} h` : d.shifts.weekOf(`${hours}${week.unknown ? "+" : ""}`, String(week.limit))}</span>
                <span aria-hidden="true">
                  <span data-count={week.hours} data-decimals={Number.isInteger(week.hours) ? 0 : 1}>{hours}</span>
                  {week.unknown ? "+" : ""}<small> h</small>
                </span>
              </p>
              {week.limit !== null && <p className="hr-of" aria-hidden="true">{d.home.r2.ofLimit(String(week.limit))}</p>}
              <span className={`stamp stamp-hero stamp-${verdictClass}`} data-intro="stamp">{d.verdict[week.verdict]}</span>
            </div>
            <ClockStage />
          </div>
        </div>
      </section>

      <section className="how" aria-labelledby="how-title" data-how>
        <div className="wrap-wide how-in">
          <div className="how-head">
            <p className="how-kick">{d.home.r2.stepsLabel}</p>
            <h2 id="how-title" className="how-title" data-reveal="lines">{d.home.r2.howTitle}</h2>
          </div>
          <div className="how-grid">
            {d.home.steps.map(([title, text], i) => (
              <div className="how-step" key={title} data-step={i}>
                <div className="how-text">
                  <span className="how-n tnum" aria-hidden="true">{i + 1}</span>
                  <h3 className="how-h">{title}</h3>
                  <p>{text}</p>
                </div>
                <div className="how-panel" data-panel={i}>{panels[i]}</div>
              </div>
            ))}
          </div>
          <div className="how-cta">
            <LoadSampleButton lang={lang} label={d.home.tryMaya} to="/shifts" variant="btn-vest" />
          </div>
        </div>
      </section>

      <section className="stat" aria-label="Child labor numbers">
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

      <div className="wrap-wide">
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
