import Link from "next/link";
import { checkShifts } from "@/lib/rules";
import { buildDraft } from "@/lib/drafts";
import { MAYA_NAME, MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import { href, otherLangPath, t, type Lang } from "@/lib/i18n";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { Shell } from "../Shell";
import { ShiftCard } from "../ShiftCard";
import { TimeCard } from "../TimeCard";
import { LoadSampleButton } from "../LoadSampleButton";

const MAYA_FEATURED_DAY = "2027-01-12"; // Tuesday: 4 PM – 11:30 PM on a school night
const MAYA_AGE = "15"; // lib/sample/maya.ts: "Maya, 15, cashier"
const DOL_CHART = "https://www.dol.gov/agencies/whd/data/charts/child-labor";

/** Where each line of the "what else" list goes, in the order of `d.home.more`. The last one is the app in the other language. */
function morePaths(lang: Lang): string[] {
  return [...["/shifts", "/paystub", "/story", "/act", "/near-me"].map((p) => href(lang, p)), otherLangPath(lang, href(lang, "/"))];
}

/** One screen, one action: the claim, one sentence, the sample button, and the real result as the picture. Nothing on this page moves. */
export function HomePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const result = checkShifts(MAYA_PROFILE, MAYA_SHIFTS);
  const featured = result.shifts.find((s) => s.shift.date === MAYA_FEATURED_DAY) ?? result.shifts[0];
  const draft = buildDraft("manager", "friendly", lang, { profile: MAYA_PROFILE, findings: result.findings, owed: 0 });
  const paths = morePaths(lang);
  const otherLang = lang === "en" ? "es" : "en";
  const step = (i: number) => (
    <div className="fx-step">
      <p className="fx-step-n tnum" aria-hidden="true">{i + 1}</p>
      <div>
        <h3 className="fx-step-h">{d.home.steps[i][0]}</h3>
        <p className="fx-step-p">{d.home.steps[i][1]}</p>
      </div>
    </div>
  );

  return (
    <Shell lang={lang} path="/">
      <section className="fx-hero" aria-labelledby="claim">
        <div className="wrap-wide fx-hero-in">
          <div className="fx-copy">
            <h1 id="claim" className="fx-claim">
              <span className="fx-l1">{d.home.claimA}</span>
              <span className="fx-l2">{d.home.claimB}</span>
            </h1>
            <p className="fx-lead">{d.home.sub}</p>
            <div className="fx-cta">
              <LoadSampleButton lang={lang} label={d.home.tryMaya} to="/shifts" variant="btn-ink btn-xl" />
              <Link className="text-link" href={href(lang, "/shifts")}>{d.home.ctaShifts}</Link>
            </div>
          </div>
          <TimeCard result={result} lang={lang} name={MAYA_NAME} age={MAYA_AGE} job={d.tasks.cashier} />
        </div>
      </section>

      <section className="fx-how" aria-labelledby="how-title">
        <div className="wrap-wide">
          <h2 id="how-title" className="fx-h">{d.home.r2.stepsLabel}</h2>
          <div className="fx-how-row">
            <div className="fx-steps">{step(0)}{step(1)}</div>
            <ShiftCard sv={featured} lang={lang} open />
          </div>
          <div className="fx-how-row">
            <div className="fx-steps">{step(2)}</div>
            <figure className="draft-card">
              <figcaption className="tc-title">{d.home.r2.draftTitle}</figcaption>
              <pre className="draft-text" lang={lang}>{draft}</pre>
            </figure>
          </div>
        </div>
      </section>

      <section className="fx-say" aria-label={lang === "en" ? "Child labor numbers" : "Cifras de trabajo de menores"}>
        <div className="wrap-wide">
          <p className="fx-say-t">
            <span className="fx-say-n tnum">{fmtInt(NUMBERS.N1_minors_fy2025, lang)}</span> {d.home.statText}.
          </p>
          <p className="fx-say-src">{d.home.statSrc}. <a className="link" href={DOL_CHART} target="_blank" rel="noopener noreferrer">{d.home.statLink}</a></p>
        </div>
      </section>

      <section className="fx-more" aria-labelledby="more-title">
        <div className="wrap-wide">
          <h2 id="more-title" className="fx-h">{d.home.moreTitle}</h2>
          <ul className="fx-more-list">
            {d.home.more.map(([name, text], i) => {
              const crossLang = i === d.home.more.length - 1;
              return (
                <li key={name}>
                  {crossLang
                    ? <a className="fx-more-a" href={paths[i]} hrefLang={otherLang} lang={otherLang}>{name}</a>
                    : <Link className="fx-more-a" href={paths[i]}>{name}</Link>}
                  <p>{text}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="fx-close" aria-labelledby="close-title">
        <div className="wrap-wide fx-close-in">
          <div>
            <h2 id="close-title" className="fx-h">{d.home.yoursTitle}</h2>
            <p className="fx-close-p">{d.home.yoursText}</p>
            <p><Link className="text-link" href={`${href(lang, "/about")}#privacy`}>{d.home.yoursLink}</Link></p>
          </div>
          <div className="fx-close-notes">
            <p><b>{d.home.noSchedule}</b> <Link className="text-link" href={href(lang, "/story")}>{d.nav.story}</Link></p>
            <p><b>{d.home.parents}</b> {d.home.parentsText} <Link className="text-link" href={href(lang, "/method")}>{d.nav.how}</Link></p>
            <p>{d.home.adults}</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}
