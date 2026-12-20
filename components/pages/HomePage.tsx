import Link from "next/link";
import { checkShifts } from "@/lib/rules";
import { fmtHours } from "@/lib/rules/format";
import { buildDraft } from "@/lib/drafts";
import { MAYA_NAME, MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import { href, otherLangPath, t, type Lang } from "@/lib/i18n";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { Shell } from "../Shell";
import { Calendar, Mark } from "../Icons";
import { ShiftCard } from "../ShiftCard";
import { TimeCard } from "../TimeCard";
import { LoadSampleButton } from "../LoadSampleButton";
import { ClockStage } from "../ClockStage";
import { ClipTile } from "../ClipTile";
import { HomeMotion } from "../HomeMotion";
import { Magnetic } from "../Magnetic";

const MAYA_FEATURED_DAY = "2027-01-12"; // Tuesday: 4 PM – 11:30 PM on a school night
const MAYA_AGE = "15"; // lib/sample/maya.ts: "Maya, 15, cashier"
const DOL_CHART = "https://www.dol.gov/agencies/whd/data/charts/child-labor";

/** [clip file, page it shows] for the tile row. The last one is the app in the other language. */
function reelTiles(lang: Lang): [string, string][] {
  return [
    ["shifts", href(lang, "/shifts")],
    ["paystub", href(lang, "/paystub")],
    ["act", href(lang, "/act")],
    ["near", href(lang, "/near-me")],
    [lang === "en" ? "es" : "check", otherLangPath(lang, href(lang, "/"))],
  ];
}

export function HomePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const fx = d.home.fx;
  const result = checkShifts(MAYA_PROFILE, MAYA_SHIFTS);
  const featured = result.shifts.find((s) => s.shift.date === MAYA_FEATURED_DAY) ?? result.shifts[0];
  const week = result.weeks[0];
  const hours = fmtHours(week.hours);
  const draft = buildDraft("manager", "friendly", lang, { profile: MAYA_PROFILE, findings: result.findings, owed: 0 });
  const verdictClass = week.verdict === "may_break" ? "flag" : week.verdict === "ok" ? "ok" : "unsure";
  const claimA = d.home.claimA.trim();
  const cut = claimA.lastIndexOf(" ");
  const [claimHead, claimTail] = [claimA.slice(0, cut), claimA.slice(cut + 1)];
  const tiles = reelTiles(lang);
  const otherLang = lang === "en" ? "es" : "en";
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
      <HomeMotion />
      <div className="preload" aria-hidden="true"><span className="logo-chip"><Mark /></span><span>{d.app}</span></div>

      {/* 1. Hero: the claim runs edge to edge, with a live clip of the real app inside the first line */}
      <section className="fx-hero" aria-labelledby="claim">
        <div className="fx-bleed fx-hero-in">
          <h1 id="claim" className="fx-claim">
            <span className="sr-only">{claimA} {d.home.claimB}</span>
            <span className="fx-claim-show" aria-hidden="true" data-intro="claim">
              <span className="fx-l1">
                <span className="fx-w" data-chars>{claimHead}</span>
                <span className="fx-tile" data-intro-tile><ClipTile name="check" /></span>
                <span className="fx-w" data-chars>{claimTail}</span>
              </span>
              <span className="fx-l2" data-chars>{d.home.claimB}</span>
            </span>
          </h1>
          <div className="fx-row">
            <div className="fx-copy">
              <p className="fx-sub" data-intro="words">{d.home.r2.sub}</p>
              <div className="fx-cta" data-intro="rise">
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

      {/* 2. How it works: pinned on wide screens. The card goes into the clock, the hands sweep, the real result appears. */}
      <section className="fx-punch" aria-labelledby="how-title" data-punch data-dark>
        <div className="fx-bleed fx-punch-in">
          <h2 id="how-title" className="sr-only">{d.home.r2.stepsLabel}</h2>
          <div className="fx-clock-slot" data-clock-slot aria-hidden="true" />
          {d.home.steps.map(([title, text], i) => (
            <div className="fx-step" key={title} data-step={i}>
              <div className="fx-step-text">
                <p className="fx-step-n tnum" aria-hidden="true">0{i + 1}</p>
                <h3 className="fx-step-h">{title}</h3>
                <p className="fx-step-p">{text}</p>
              </div>
              <div className="fx-panel" data-panel={i}><div className="tilt" data-tilt>{panels[i]}</div></div>
            </div>
          ))}
          <div className="fx-punch-cta">
            <LoadSampleButton lang={lang} label={d.home.tryMaya} to="/shifts" variant="btn-vest" />
          </div>
        </div>
      </section>

      {/* 3. One statement: the real number, filled in word by word as you scroll */}
      <section className="fx-say" data-sheet aria-label={lang === "en" ? "Child labor numbers" : "Cifras de trabajo infantil"} data-say>
        <div className="fx-bleed">
          <p className="fx-say-t" data-scrub-fill>
            <span className="fx-say-n tnum">{fmtInt(NUMBERS.N1_minors_fy2025, lang)}</span> {d.home.statText}.
          </p>
          <p className="fx-say-src">{d.home.statSrc}. <a className="link" href={DOL_CHART} target="_blank" rel="noopener noreferrer">{d.home.statLink}</a></p>
        </div>
      </section>

      {/* 4. A row of clips of the real app */}
      <section className="fx-reel" data-sheet aria-labelledby="reel-title" data-reel data-dark>
        <div className="fx-bleed fx-reel-head">
          <h2 id="reel-title" className="fx-reel-h" data-reveal="lines">{fx.reelTitle}</h2>
          <p className="fx-reel-sub"><span className="sample">{d.sampleTag}</span> {fx.reelSub}</p>
        </div>
        <div className="fx-reel-view" data-reel-view>
          <ul className="fx-reel-track" data-reel-track>
            {tiles.map(([clip, to], i) => {
              const [name, text] = fx.tiles[i];
              const crossLang = i === tiles.length - 1;
              const inner = (
                <>
                  <span className="fx-card-media tilt" data-tilt><ClipTile name={clip} /></span>
                  <span className="fx-card-t" lang={crossLang ? otherLang : undefined}>{name}</span>
                  <span className="fx-card-s">{text}</span>
                </>
              );
              return (
                <li className="fx-card" key={clip}>
                  {crossLang ? <a className="fx-card-a" href={to} hrefLang={otherLang}>{inner}</a> : <Link className="fx-card-a" href={to}>{inner}</Link>}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 5. Closing: privacy + the one action, over a giant pale word that drifts at its own speed */}
      <section className="fx-close" aria-labelledby="close-title" data-close>
        <p className="fx-bgword" aria-hidden="true" data-bgword>{fx.bgWord}</p>
        <div className="fx-bleed fx-close-in">
          <h2 id="close-title" className="fx-close-h" data-reveal="lines">{d.home.yoursTitle}</h2>
          <div className="fx-close-side">
            <p className="fx-close-p">{d.home.yoursText}</p>
            <p className="fx-close-cta">
              <Magnetic>
                <Link className="btn btn-ink btn-xl" href={href(lang, "/shifts")}><Calendar />{d.home.ctaShifts}</Link>
              </Magnetic>
            </p>
          </div>
          <div className="fx-close-notes">
            <p><b>{d.home.parents}</b> {d.home.parentsText} <Link className="text-link" href={href(lang, "/method")}>{d.nav.how}</Link></p>
            <p>{d.home.adults}</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}
