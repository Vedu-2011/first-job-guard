import v3 from "@/lib/proofResultsV3.json";
import { t, type Lang } from "@/lib/i18n";
import { REPO_URL } from "../Shell";
import { pct, rangePct, type Wilson } from "./proofFormat";

/** Big percent first, then the count and the 95% range, so three columns still fit a phone. */
function Cell({ w, lang }: { w: Wilson; lang: Lang }) {
  const en = lang === "en";
  return (
    <td className="tnum">
      <b>{pct(w.k, w.n, lang)}</b>
      <div className="small muted">{w.k} {en ? "of" : "de"} {w.n}</div>
      <div className="small muted">{en ? "range" : "rango"} {rangePct(w.lo ?? 0, lang)}–{rangePct(w.hi ?? 1, lang)}%</div>
    </td>
  );
}

function Table({ label, head, children }: { label: string; head: string[]; children: React.ReactNode }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl" aria-label={label}>
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/**
 * The one fair score for the app as it was on Dec 25 2026, before the job 580 fixes. Numbers come from lib/proofResultsV3.json (scripts/proof/v3_page.mjs).
 * The plan (docs/proof/v3/PRE-RUN.md) allows no "beats" and no "fewer false alarms" claim for this run.
 */
export function ProofResultsV3({ lang }: { lang: Lang }) {
  const r = t(lang).research;
  const en = lang === "en";
  const { app, base, weeks, misses, ageNotStated, after9pm, labelledOnly: lab } = v3;
  const of = (k: number, n: number) => `${k} ${en ? "of" : "de"} ${n}`;
  const flags = (s: Wilson) => `${of(s.k, s.n)} (${pct(s.k, s.n, lang)})`;
  const appName = en ? "This app" : "Esta app";
  const baseName = en ? "Plain AI model" : "Modelo de IA solo";
  const why = en
    ? [
        `${misses.unreadable} missed: the app said it could not find a work story in the words. It did that on ${of(v3.readsUnreadable, v3.reads)} tries. The test gave it the government's short summary, such as “19 employees worked during school hours…”, not a teen's own story.`,
        `${misses.flagged_other} missed: it flagged a rule, but not this one.`,
        `${misses.nothing_to_check} missed: it found no time, hour count or job task to check.`,
        `${misses.asked} missed: it asked a question instead of deciding.`,
        `It never named the summer “after 9 p.m.” limit (${of(after9pm.found, after9pm.n)}). In ${after9pm.readNotFlagged} of those it did read a shift ending after 9 p.m. on a non-school day, and still did not flag it. The test had told it school was in session.`,
        "I did not reword the cases and try again. The test runs once.",
      ]
    : [
        `${misses.unreadable} que se le escaparon: la app dijo que no encontró una historia de trabajo en las palabras. Eso pasó en ${of(v3.readsUnreadable, v3.reads)} intentos. La prueba le dio el resumen corto del gobierno, como “19 employees worked during school hours…”, no la historia contada por un joven.`,
        `${misses.flagged_other}: alertó sobre una regla, pero no sobre esta.`,
        `${misses.nothing_to_check}: no encontró ninguna hora, cantidad de horas ni tarea que revisar.`,
        `${misses.asked}: hizo una pregunta en vez de decidir.`,
        `Nunca nombró el límite de verano de “después de las 9 p. m.” (${of(after9pm.found, after9pm.n)}). En ${after9pm.readNotFlagged} de esos sí leyó un turno que terminó después de las 9 p. m. en un día sin clases, y aun así no alertó. La prueba le había dicho que había clases.`,
        "No cambié las palabras de los casos para probar otra vez. La prueba se corre una sola vez.",
      ];
  const limits = en
    ? [
        "Every real case is a violation, so only the made-up weeks can show false alarms. An AI made those weeks from official pages and another AI checked them. A person has not.",
        "One AI labelled each real case. A person has not checked the labels yet.",
        `The plain AI model was given a list of the ${v3.plainAiCodes} kinds of violation, with their hour and age limits, to pick from. It was not given the app's law pages or rule checker. The earlier tests below used the same list.`,
        "The app was told school was in session. The plain AI model was not told.",
        "The plain AI model may have seen these public releases when it was trained.",
        "The cases were picked, not drawn at random, and facts from one case go together, so the true ranges are wider than shown.",
        "My first run stopped at its spending limit with the app's answers for 9 made-up weeks not yet sent. I sent those 9 later the same day, through a slower, cheaper queue, before I had read or scored any answer.",
        "The app ran in English.",
      ]
    : [
        "Todos los casos reales son infracciones, así que solo las semanas inventadas pueden mostrar falsas alarmas. Una IA hizo esas semanas con páginas oficiales y otra IA las revisó. Ninguna persona las ha revisado.",
        "Una IA etiquetó cada caso real. Todavía ninguna persona revisó las etiquetas.",
        `Al modelo de IA solo se le dio una lista de ${v3.plainAiCodes} tipos de infracción, con sus límites de horas y edad, para escoger. No recibió las páginas de la ley ni el revisor de reglas de la app. Las pruebas anteriores de abajo usaron la misma lista.`,
        "A la app se le dijo que había clases. Al modelo de IA solo no.",
        "El modelo de IA solo pudo haber visto estos comunicados públicos al entrenarse.",
        "Los casos se escogieron, no salieron al azar, y los hechos de un mismo caso van juntos, así que los rangos reales son más amplios.",
        "Mi primera corrida paró en su límite de gasto sin enviar las respuestas de la app para 9 semanas inventadas. Envié esas 9 más tarde el mismo día, por una fila más lenta y barata, antes de leer o calificar ninguna respuesta.",
        "La app se probó en inglés.",
      ];
  return (
    <section className="stack-20" aria-labelledby="proof">
      <div className="tint stack read">
        <h2 id="proof" className="h2">{r.resultsTitle}</h2>
        <p className="h3">
          {en
            ? `On Dec 25, the app found ${app.found.k} of ${app.found.n} labeled violations (${pct(app.found.k, app.found.n, lang)}). A plain AI model, given only a list of violation types, found ${base.found.k} (${pct(base.found.k, base.found.n, lang)}).`
            : `El 25 de diciembre, la app halló ${app.found.k} de ${app.found.n} infracciones etiquetadas (${pct(app.found.k, app.found.n, lang)}). Un modelo de IA solo, con una lista de tipos de infracción, halló ${base.found.k} (${pct(base.found.k, base.found.n, lang)}).`}
        </p>
        <p>
          {en
            ? "The 37 of 84 result is from before these fixes; I haven't scored the fixed version on new cases yet. The fixes: hours with no day given, a shift that starts too early and ends too late, and a job at 13 or younger with no hours given."
            : "El resultado de 37 de 84 es de antes de estos arreglos; todavía no he calificado la versión arreglada con casos nuevos. Los arreglos: horas sin decir qué día, un turno que empieza muy temprano y termina muy tarde, y un trabajo a los 13 años o menos sin decir las horas."}
        </p>
        <p>
          {en
            ? `When the app named a violation on my test's list, it was right ${app.precision.k} of ${app.precision.n} times (${pct(app.precision.k, app.precision.n, lang)}). The plain AI model was right ${base.precision.k} of ${base.precision.n} times (${pct(base.precision.k, base.precision.n, lang)}). Most of that gap comes from facts with no violation label. On labeled facts only (worked out after the run) it was ${pct(lab.app.precision.k, lab.app.precision.n, lang)} against ${pct(lab.base.precision.k, lab.base.precision.n, lang)}. The app found less than half as much, so I do not claim the app is more accurate.`
            : `Cuando la app nombró una infracción de la lista de mi prueba, acertó ${app.precision.k} de ${app.precision.n} veces (${pct(app.precision.k, app.precision.n, lang)}). El modelo de IA solo acertó ${base.precision.k} de ${base.precision.n} veces (${pct(base.precision.k, base.precision.n, lang)}). La mayor parte de esa diferencia viene de hechos sin ninguna infracción etiquetada. Solo con los hechos etiquetados (calculado después de la corrida) fue ${pct(lab.app.precision.k, lab.app.precision.n, lang)} contra ${pct(lab.base.precision.k, lab.base.precision.n, lang)}. La app halló menos de la mitad, así que no afirmo que la app sea más precisa.`}
        </p>
        <p>
          {en
            ? "So if the app flags nothing, that does not mean nothing is wrong."
            : "Así que si la app no alerta nada, no quiere decir que todo esté bien."}
        </p>
        <p className="small muted">
          {r.resultsIntro} {en
            ? `${v3.cases} new real cases from the U.S. Department of Labor and state agencies, run once on Dec 25, 2026, on the story page as it was that day.`
            : `${v3.cases} casos reales nuevos del Departamento de Trabajo de EE. UU. y de agencias estatales, corridos una sola vez el 25 de diciembre de 2026, en la página de historias tal como estaba ese día.`}
        </p>
      </div>

      <div className="stack-12">
        <h3 className="h3">{en ? "Real cases" : "Casos reales"}</h3>
        <p className="small muted read">
          {en
            ? `${v3.facts_with_age} facts give an age. “Couldn't tell” means no violation was named and it did not say all was fine: a question, “I can't tell”, or no answer. ${v3.facts_with_age - lab.facts} of these facts have no violation label, so any violation named on them counted as wrong.`
            : `${v3.facts_with_age} hechos dan una edad. “No pudo saber” significa que no nombró ninguna infracción ni dijo que todo estaba bien: una pregunta, “no puedo saberlo” o ninguna respuesta. ${v3.facts_with_age - lab.facts} de estos hechos no tienen ninguna infracción etiquetada, así que cualquier infracción nombrada en ellos contó como error.`}
        </p>
        <Table label={en ? "Real cases" : "Casos reales"} head={[en ? "What" : "Qué", appName, baseName]}>
          <tr><th scope="row" className="row-h">{en ? "Violations found" : "Infracciones halladas"}</th><Cell w={app.found} lang={lang} /><Cell w={base.found} lang={lang} /></tr>
          <tr><th scope="row" className="row-h">{en ? "Flags that matched" : "Alertas que coincidieron"}</th><Cell w={app.precision} lang={lang} /><Cell w={base.precision} lang={lang} /></tr>
          <tr><th scope="row" className="row-h">{en ? "Couldn't tell" : "No pudo saber"}</th><Cell w={app.cant_tell} lang={lang} /><Cell w={base.cant_tell} lang={lang} /></tr>
        </Table>
        <p className="small muted read">
          {en
            ? `${ageNotStated.n} more facts give no age. The app needs an age, so it did not run on them. The plain AI model named a violation on ${ageNotStated.baseNamedARule} of them.`
            : `Otros ${ageNotStated.n} hechos no dan la edad. La app necesita la edad, así que no corrió con ellos. El modelo de IA solo nombró una infracción en ${ageNotStated.baseNamedARule}.`}
        </p>
      </div>

      <div className="stack-12">
        <h3 className="h3">{en ? "Legal work weeks: false alarms" : "Semanas legales: falsas alarmas"}</h3>
        <p className="small muted read">
          {en
            ? `${weeks.n} made-up weeks that break no hour rule, built from official pages (${weeks.states} states, ages 14 to 17, ${weeks.atLimit} exactly at a limit). Any “may break a rule” is a false alarm.`
            : `${weeks.n} semanas inventadas que no rompen ninguna regla de horas, hechas con páginas oficiales (${weeks.states} estados, de 14 a 17 años, ${weeks.atLimit} justo en un límite). Cualquier “puede romper una regla” es una falsa alarma.`}
        </p>
        <Table label={en ? "Legal work weeks" : "Semanas legales"} head={[en ? "Who" : "Quién", en ? "False alarms" : "Falsas alarmas", en ? "Couldn't tell" : "No pudo saber"]}>
          <tr><th scope="row" className="row-h">{en ? "This app: story page" : "Esta app: página de historias"}</th><td className="tnum">{flags({ k: weeks.story.false_alarms, n: weeks.n })}</td><td className="tnum">{flags({ k: weeks.story.cant_tell, n: weeks.n })}</td></tr>
          <tr><th scope="row" className="row-h">{en ? "This app: Shifts page, no AI" : "Esta app: página de turnos, sin IA"}</th><td className="tnum">{flags({ k: weeks.typed.false_alarms, n: weeks.n })}</td><td className="tnum">{flags({ k: weeks.typed.cant_tell, n: weeks.n })}</td></tr>
          <tr><th scope="row" className="row-h">{baseName}</th><td className="tnum">{flags({ k: weeks.base.false_alarms, n: weeks.n })}</td><td className="tnum">{flags({ k: weeks.base.cant_tell, n: weeks.n })}</td></tr>
        </Table>
        <p className="small muted read">
          {en
            ? "With counts this small, the difference in false alarms could be chance."
            : "Con números tan pequeños, la diferencia en falsas alarmas puede ser casualidad."}
        </p>
      </div>

      <section className="stack read" aria-labelledby="proof-why">
        <h3 id="proof-why" className="h3">{en ? `Why the app missed ${v3.missedTotal}` : `Por qué se le escaparon ${v3.missedTotal}`}</h3>
        <ul className="stack" style={{ paddingLeft: 20 }}>{why.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section className="stack read" aria-labelledby="proof-limits">
        <h3 id="proof-limits" className="h3">{en ? "What this test does not show" : "Lo que esta prueba no muestra"}</h3>
        <ul className="stack" style={{ paddingLeft: 20 }}>{limits.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="small muted">
          {en ? "The plan, written before the run, and the results are in " : "El plan, escrito antes de la corrida, y los resultados están en "}
          <a className="link" href={`${REPO_URL}/blob/next/docs/proof/v3/PRE-RUN.md`}>PRE-RUN.md</a>
          {en ? " and " : " y "}
          <a className="link" href={`${REPO_URL}/blob/next/docs/proof/v3/RESULTS-V3.md`}>RESULTS-V3.md</a>.
        </p>
      </section>
    </section>
  );
}
