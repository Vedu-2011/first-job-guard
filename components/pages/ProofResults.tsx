import proof from "@/lib/proofResults.json";
import { t, type Lang } from "@/lib/i18n";
import { REPO_URL } from "../Shell";

interface Side {
  tp: number;
  fp: number;
  fn: number;
  precision: { k: number; n: number };
  recall: { k: number; n: number };
}

/** One decimal, never rounded up to a whole number, so "70.5%" never becomes "71%". */
const pct = (k: number, n: number, lang: Lang): string =>
  n === 0 ? "—" : `${((100 * k) / n).toFixed(1).replace(".", lang === "en" ? "." : ",")}%`;

function Row({ name, s, lang }: { name: string; s: Side; lang: Lang }) {
  return (
    <tr>
      <td data-label={lang === "en" ? "Who" : "Quién"}><b>{name}</b></td>
      <td className="tnum">{s.recall.k} / {s.recall.n} ({pct(s.recall.k, s.recall.n, lang)})</td>
      <td className="tnum">{s.precision.k} / {s.precision.n} ({pct(s.precision.k, s.precision.n, lang)})</td>
    </tr>
  );
}

function SplitTable({ title, cases, app, base, lang }: { title: string; cases: number; app: Side; base: Side; lang: Lang }) {
  const en = lang === "en";
  return (
    <section className="stack-12" aria-label={title}>
      <h3 className="h3">{title}</h3>
      <p className="small muted">{en ? `${cases} real cases.` : `${cases} casos reales.`}</p>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th scope="col">{en ? "Who" : "Quién"}</th>
              <th scope="col">{en ? "Violations found" : "Infracciones halladas"}</th>
              <th scope="col">{en ? "Flags that matched" : "Alertas correctas"}</th>
            </tr>
          </thead>
          <tbody>
            <Row name={en ? "This app" : "Esta app"} s={app} lang={lang} />
            <Row name={en ? "Plain AI model" : "Modelo de IA sin reglas"} s={base} lang={lang} />
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ProofResults({ lang }: { lang: Lang }) {
  const r = t(lang).research;
  const en = lang === "en";
  const ho = proof.heldout, ca = proof.heldout_ca, syn = proof.synthetic;
  if (!ho || !ca || !syn) return null;
  const up = (100 * syn.upperBound).toFixed(1).replace(".", en ? "." : ",");
  const limits = en
    ? [
        "Every real case is a violation, so the real cases cannot show false alarms. Only the made-up weeks can, and an AI made them from the official text.",
        "Only 9 real California cases.",
        "I tested typed facts, not photos. The photo reader is not tested here.",
        "The plain AI model may have seen these public releases when it was trained.",
        "One AI labelled each case. A person has not checked the labels yet.",
        "I did not run the plain AI model more than once, so I do not know how much it changes from run to run.",
        `${proof.heldoutInputErrorFacts} test facts never reached the rules because of a mistake in my test setup (a case in two states). I did not rerun, so they count as misses.`,
      ]
    : [
        "Todos los casos reales son infracciones, así que no sirven para medir falsas alarmas. Solo las semanas inventadas, y las hizo una IA con el texto oficial.",
        "Solo 9 casos reales de California.",
        "Probé hechos escritos, no fotos. El lector de fotos no se probó aquí.",
        "El modelo de IA sin reglas pudo haber visto estos comunicados públicos al entrenarse.",
        "Una IA etiquetó cada caso. Todavía ninguna persona revisó las etiquetas.",
        "No corrí el modelo de IA más de una vez, así que no sé cuánto cambia entre corridas.",
        `${proof.heldoutInputErrorFacts} hechos de prueba nunca llegaron a las reglas por un error en mi montaje de prueba (un caso en dos estados). No volví a correrlo, así que cuentan como fallos.`,
      ];
  return (
    <section className="stack-20" aria-labelledby="proof">
      <div className="tint stack read">
        <h2 id="proof" className="h2">{r.resultsTitle}</h2>
        <p>{r.resultsIntro}</p>
        <p>
          {en
            ? `The plain AI model found more of the violations than the app: ${ho.base.recall.k} of ${ho.base.recall.n} (${pct(ho.base.recall.k, ho.base.recall.n, lang)}) against ${ho.app.recall.k} of ${ho.app.recall.n} (${pct(ho.app.recall.k, ho.app.recall.n, lang)}). When they flagged something, both were right about as often (${pct(ho.app.precision.k, ho.app.precision.n, lang)} for the app, ${pct(ho.base.precision.k, ho.base.precision.n, lang)} for the plain AI model). So I do not claim the app finds more.`
            : `El modelo de IA sin reglas halló más infracciones que la app: ${ho.base.recall.k} de ${ho.base.recall.n} (${pct(ho.base.recall.k, ho.base.recall.n, lang)}) contra ${ho.app.recall.k} de ${ho.app.recall.n} (${pct(ho.app.recall.k, ho.app.recall.n, lang)}). Cuando alertaron, ambos acertaron casi igual (${pct(ho.app.precision.k, ho.app.precision.n, lang)} la app, ${pct(ho.base.precision.k, ho.base.precision.n, lang)} el modelo sin reglas). Por eso no afirmo que la app halle más.`}
        </p>
        <p>
          {en
            ? `What the app adds: every finding links to the official rule, and it says "can't tell" instead of guessing. When the age was not given, the plain AI model guessed a violation on ${proof.heldoutAgeNotStated?.baselineGuessed} of ${proof.heldoutAgeNotStated?.n} facts; the app asked for the age.`
            : `Lo que añade la app: cada hallazgo enlaza a la regla oficial y dice "no puedo saber" en vez de adivinar. Cuando no se dio la edad, el modelo sin reglas adivinó una infracción en ${proof.heldoutAgeNotStated?.baselineGuessed} de ${proof.heldoutAgeNotStated?.n} hechos; la app pidió la edad.`}
        </p>
      </div>
      <SplitTable lang={lang} title={en ? "Held-out real cases (scored once)" : "Casos reales reservados (calificados una vez)"} cases={ho.cases} app={ho.app} base={ho.base} />
      <SplitTable lang={lang} title={en ? "California real cases" : "Casos reales de California"} cases={ca.cases} app={ca.app} base={ca.base} />
      <section className="stack read" aria-label={en ? "False alarms on made-up weeks" : "Falsas alarmas en semanas inventadas"}>
        <h3 className="h3">{en ? "False alarms on made-up weeks and paystubs" : "Falsas alarmas en semanas y talones inventados"}</h3>
        <p>
          {en
            ? `On ${syn.weeks} made-up legal work weeks (half of them exactly at a limit), the app flagged ${syn.appFalseAlarms} and the plain AI model flagged ${syn.baseFalseAlarms}. ${syn.appFalseAlarms} of ${syn.weeks} does not prove the true rate is zero: it could still be as high as ${up}%.`
            : `En ${syn.weeks} semanas de trabajo inventadas y legales (la mitad justo en el límite), la app alertó ${syn.appFalseAlarms} y el modelo sin reglas alertó ${syn.baseFalseAlarms}. ${syn.appFalseAlarms} de ${syn.weeks} no prueba que la tasa real sea cero: aún podría llegar a ${up}%.`}
        </p>
        <p>
          {en
            ? `On 20 made-up paystubs the app flagged ${syn.anyFinding} of the ${syn.underpaying} underpaid ones and ${syn.stubsCorrectFalseAlarms} of the ${syn.stubsCorrect} correct ones. It named the minimum-wage problem itself on ${syn.minWageStrict} of ${syn.underpaying}; it caught the rest because the total paid did not match rate times hours.`
            : `En 20 talones de pago inventados la app marcó ${syn.anyFinding} de los ${syn.underpaying} con pago bajo y ${syn.stubsCorrectFalseAlarms} de los ${syn.stubsCorrect} correctos. Nombró el problema del salario mínimo en ${syn.minWageStrict} de ${syn.underpaying}; el resto lo halló porque el total pagado no cuadraba con tarifa por horas.`}
        </p>
      </section>
      <section className="stack read" aria-labelledby="proof-limits">
        <h3 id="proof-limits" className="h3">{en ? "What this test does not show" : "Lo que esta prueba no muestra"}</h3>
        <ul className="stack" style={{ paddingLeft: 20 }}>{limits.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="small muted">
          {en ? "Every miss and false alarm, with the reason, is in " : "Cada fallo y falsa alarma, con su razón, está en "}
          <a className="link" href={`${REPO_URL}/blob/next/docs/proof/RESULTS.md`}>docs/proof/RESULTS.md</a>.
        </p>
      </section>
    </section>
  );
}
