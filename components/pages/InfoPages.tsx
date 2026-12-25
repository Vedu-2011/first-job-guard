import Link from "next/link";
import { getRules } from "@/lib/rules";
import { translateCite } from "@/lib/rules/live/adapt";
import { href, t, type Lang } from "@/lib/i18n";
import { AI_RETENTION_URL } from "@/lib/links";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { PICKABLE_STATES, stateName } from "@/lib/states";
import { PageBody } from "./simple";
import { RulesFilter } from "./RulesFilter";
import { ProofResults } from "./ProofResults";
import { PRESSURE_COPY } from "./pressureCopy";
import { REPO_URL } from "../Shell";

const ageRange = (a: number[]) => (a.length ? (a.length === 1 ? `${a[0]}` : `${Math.min(...a)}–${Math.max(...a)}`) : "—");
const DOL_CHART = "https://www.dol.gov/agencies/whd/data/charts/child-labor";

export function MethodPage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const m = d.method;
  const { rules, repeats } = getRules();
  const places = ["US", ...PICKABLE_STATES].map((code) => ({ code, name: code === "US" ? m.federal : stateName(code), count: rules.filter((r) => r.jurisdiction === code).length }));
  return (
    <PageBody lang={lang} path="/method" wide>
      <div className="stack-20">
        <h1 className="h1">{m.title}</h1>
        <div className="steps">
          {m.blocks.map(([b, x], i) => (
            <div className="step" key={b}><span className="n" aria-hidden="true">{i + 1}</span><span><b>{b}</b>{x}</span></div>
          ))}
        </div>
        <section className="stack-12" aria-labelledby="rules">
          <h2 id="rules" className="h2">{m.rulesTitle}</h2>
          <p>{m.rulesCount(rules.length)}</p>
          <p className="small muted">{m.rulesWhy(rules.length + repeats, repeats, rules.length)}</p>
          <RulesFilter label={m.showFor} all={m.showAll(rules.length)} places={places} />
          <div className="tbl-wrap">
            <table className="tbl tbl-rules">
              <thead><tr><th scope="col">{m.rule}</th><th scope="col">{m.ages}</th><th scope="col">{m.where}</th><th scope="col">{m.source}</th><th scope="col">{m.read}</th></tr></thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id} data-where={r.jurisdiction}>
                    <td style={{ minWidth: 220 }}>
                      <p style={{ fontWeight: 700 }}>{lang === "en" ? r.plain : r.plain_es}</p>
                      <p className="small muted" lang="en">{lang === "es" && <span lang="es">Texto oficial en inglés: </span>}“{r.quote}”</p>
                    </td>
                    <td data-label={m.ages}>{ageRange(r.ages)}</td>
                    <td data-label={m.where}>{r.jurisdiction === "US" ? m.federal : stateName(r.jurisdiction)}</td>
                    <td data-label={m.source}><a className="src-chip" href={r.source_url} target="_blank" rel="noopener noreferrer">{translateCite(r.cite, lang)}</a></td>
                    <td className="tnum" data-label={m.read} style={{ whiteSpace: "nowrap" }}>{r.read_on}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="tint stack" aria-labelledby="notyet">
          <h2 id="notyet" className="h2">{m.notYet}</h2>
          <ul className="stack" style={{ paddingLeft: 20 }}>{m.notYetList.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <p className="small muted">{d.disclaimer} {d.footer}</p>
      </div>
    </PageBody>
  );
}

export function ResearchPage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const r = d.research;
  const N = NUMBERS;
  const en = lang === "en";
  const chart = en ? "U.S. Department of Labor yearly chart" : "Gráfica anual del Departamento de Trabajo de EE. UU.";
  const casefile = en ? `U.S. Department of Labor case file (all years, ${fmtInt(N.N5_casefile_cases, lang)} cases)` : `Archivo de casos del Departamento de Trabajo de EE. UU. (todos los años, ${fmtInt(N.N5_casefile_cases, lang)} casos)`;
  const stats: [string, string, string][] = [
    [fmtInt(N.N1_minors_fy2025, lang), en ? `minors found in jobs that broke child labor law in FY2025 (${fmtInt(N.N1_minors_fy2013, lang)} in FY2013)` : `menores en empleos que violaban las leyes de trabajo de menores en el año fiscal 2025 (${fmtInt(N.N1_minors_fy2013, lang)} en 2013)`, chart],
    [fmtInt(N.N4_haz_minors_fy2025, lang), en ? "of them in jobs the law calls hazardous for teens (FY2025)" : "de ellos en trabajos que la ley llama peligrosos para jóvenes (año fiscal 2025)", chart],
    [`${N.N6_food_minors_pct}%`, en ? "of minors in the case file worked in restaurants and food service" : "de los menores en el archivo trabajaban en restaurantes y comida", casefile],
    [`$${fmtInt(N.N3_penalties_fy2025 / 1e6, lang)}M`, en ? "in child labor penalties in FY2025" : "en multas por trabajo de menores en el año fiscal 2025", chart],
  ];
  return (
    <PageBody lang={lang} path="/research" wide>
      <div className="stack-20">
        <h1 className="h1">{r.title}</h1>
        <ProofResults lang={lang} />
        <section className="stack-12" aria-labelledby="nums">
          <h2 id="nums" className="h2">{r.numbersTitle}</h2>
          <div className="grid-2 stack-12">
            {stats.map(([num, text, from]) => (
              <div className="ink-block" key={num}>
                <p className="tnum" style={{ font: "800 44px/1 var(--display)", color: "var(--vest)" }}>{num}</p>
                <p>{text}</p>
                <p className="small" style={{ opacity: 0.8 }}>{en ? "Source" : "Fuente"}: {from}</p>
              </div>
            ))}
          </div>
          <p className="small muted">{d.home.statSrc}. <a className="link" href={DOL_CHART}>dol.gov/agencies/whd/data/charts/child-labor</a></p>
        </section>
        <section className="stack read" aria-labelledby="limits">
          <h2 id="limits" className="h2">{r.limitsTitle}</h2>
          <ul className="stack" style={{ paddingLeft: 20 }}>{r.limits.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <section className="stack read" aria-labelledby="fb">
          <h2 id="fb" className="h2">{r.feedbackTitle}</h2>
          <p className="muted">{r.feedbackNone}</p>
        </section>
      </div>
    </PageBody>
  );
}

/** The minors-in-violation count in the why line (FY2025); it links to the chart it comes from. */
const DOL_FIGURE = "5,272";

export function AboutPage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const [beforeFigure, afterFigure] = d.about.why.split(DOL_FIGURE);
  const en = lang === "en";
  const credits: [string, string, string][] = [
    [en ? "U.S. Department of Labor, Wage and Hour Division" : "Departamento de Trabajo de EE. UU., División de Horas y Salarios", en ? "child labor rules, enforcement data and charts" : "reglas de trabajo de menores, datos de inspecciones y gráficas", DOL_CHART],
    ["eCFR — 29 CFR Part 570", en ? "the federal child labor rules" : "las reglas federales de trabajo de menores", "https://www.ecfr.gov/current/title-29/subtitle-B/chapter-V/subchapter-A/part-570"],
    ["California DLSE", en ? "California rules for working minors" : "reglas de California para menores que trabajan", "https://www.dir.ca.gov/dlse/MinorsSummaryCharts.pdf"],
    ["Claude (Anthropic)", en ? "reads photos into fields; helped write the code" : "lee fotos y llena campos; ayudó a escribir el código", "https://www.anthropic.com"],
    ["Next.js, React, zod, Tailwind", en ? "app framework and tools" : "herramientas de la app", REPO_URL],
  ];
  return (
    <PageBody lang={lang} path="/about">
      <div className="stack-20">
        <h1 className="h1">{d.about.title}</h1>
        <p>{beforeFigure}<a className="link" href={DOL_CHART}>{DOL_FIGURE}</a>{afterFigure}</p>
        <p>{d.about.text}</p>
        <section id="privacy" className="stack-12" aria-labelledby="pr">
          <h2 id="pr" className="h2">{d.about.privacyTitle}</h2>
          <p>{d.home.yoursText}</p>
          <p>{d.about.privacyAi} <a className="link" href={AI_RETENTION_URL}>{d.about.privacyLink}</a></p>
        </section>
        <section id="credits" className="stack-12" aria-labelledby="cr">
          <h2 id="cr" className="h2">{d.about.credits}</h2>
          <ul className="stack-12" style={{ listStyle: "none", padding: 0 }}>
            {credits.map(([name, what, url]) => (
              <li key={name} className="card stack"><a className="link" href={url} style={{ fontWeight: 700 }}>{name}</a><span className="small">{what}</span></li>
            ))}
          </ul>
        </section>
        <a className="btn btn-white" href={REPO_URL}>{d.about.github}</a>
      </div>
    </PageBody>
  );
}

export function MorePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const links: [string, string][] = [["/start", d.nav.start], ["/story", d.nav.story], ["/act", d.nav.act], ["/pushed", PRESSURE_COPY[lang].title], ["/method", d.nav.how], ["/research", d.nav.research], ["/about", d.nav.about]];
  return (
    <PageBody lang={lang} path="/more">
      <div className="stack-12">
        <h1 className="h1">{d.nav.more}</h1>
        {links.map(([p, label]) => <Link key={p} className="choice" href={href(lang, p)}>{label}</Link>)}
      </div>
    </PageBody>
  );
}
