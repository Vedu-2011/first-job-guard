import proof from "@/lib/proofResults.json";
import pl from "@/lib/photoListingResults.json";
import v2 from "@/lib/proofResultsV2.json";
import type { Lang } from "@/lib/i18n";
import { REPO_URL } from "../Shell";
import { PhotoListingResults } from "./PhotoListingResults";
import { pct, withRange, type Side } from "./proofFormat";
import { ProofResultsV2 } from "./ProofResultsV2";
import { ProofResultsV3 } from "./ProofResultsV3";

function Row({ name, s, lang }: { name: string; s: Side; lang: Lang }) {
  return (
    <tr>
      <td data-label={lang === "en" ? "Who" : "Quién"}><b>{name}</b></td>
      <td className="tnum">{s.recall.k} / {s.recall.n} ({pct(s.recall.k, s.recall.n, lang)})</td>
      <td className="tnum">{s.precision.k} / {s.precision.n} ({pct(s.precision.k, s.precision.n, lang)})</td>
    </tr>
  );
}

function SplitTable({ title, note, app, base, lang }: { title: string; note: string; app: Side; base: Side; lang: Lang }) {
  const en = lang === "en";
  return (
    <section className="stack-12" aria-label={title}>
      <h3 className="h3">{title}</h3>
      <p className="small muted">{note}</p>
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
  const en = lang === "en";
  const { strict, base, hybrid } = v2;
  const ho = proof.heldout, ca = proof.heldout_ca, syn = proof.synthetic;
  if (!ho || !ca || !syn) return null;
  const up = (100 * syn.upperBound).toFixed(1).replace(".", en ? "." : ",");
  const limits = en
    ? [
        "Every real case is a violation, so the real cases cannot show false alarms. Only the made-up weeks can, and an AI made them from the official text.",
        `Only 9 real California cases. One does not give an age, so I scored ${ca.cases}.`,
        `This test used typed facts, not photos. I tested the photo reader on its own, on ${pl.photo.pictures} made-up pictures: ${withRange(pl.photo.right, lang)} of the printed values were right. See the photo test below.`,
        "The plain AI model may have seen these public releases when it was trained.",
        "One AI labelled each case. A person has not checked the labels yet.",
        "I did not run the plain AI model more than once, so I do not know how much it changes from run to run.",
        `${proof.heldoutInputErrorFacts} test facts never reached the rules because of a mistake in my test setup (a case in two states). I did not rerun, so they count as misses.`,
      ]
    : [
        "Todos los casos reales son infracciones, así que no sirven para medir falsas alarmas. Solo las semanas inventadas, y las hizo una IA con el texto oficial.",
        `Solo 9 casos reales de California. Uno no da la edad, así que califiqué ${ca.cases}.`,
        `Esta prueba usó hechos escritos, no fotos. Probé el lector de fotos aparte, con ${pl.photo.pictures} imágenes inventadas: ${withRange(pl.photo.right, lang)} de los valores impresos salieron bien. Mira la prueba de fotos más abajo.`,
        "El modelo de IA sin reglas pudo haber visto estos comunicados públicos al entrenarse.",
        "Una IA etiquetó cada caso. Todavía ninguna persona revisó las etiquetas.",
        "No corrí el modelo de IA más de una vez, así que no sé cuánto cambia entre corridas.",
        `${proof.heldoutInputErrorFacts} hechos de prueba nunca llegaron a las reglas por un error en mi montaje de prueba (un caso en dos estados). No volví a correrlo, así que cuentan como fallos.`,
      ];
  return (
    <div className="stack-20">
      <ProofResultsV3 lang={lang} />
      <details>
        <summary className="h3" style={{ cursor: "pointer", padding: "12px 0" }}>{en ? "Earlier tests, on older versions of the app (Dec 19, 2026)" : "Pruebas anteriores, con versiones viejas de la app (19 de diciembre de 2026)"}</summary>
        <div className="stack-20">
          <div className="tint stack read">
        <p className="h3">
          {en
            ? `When the rule checker flagged something, it was right ${pct(strict.precision.k, strict.precision.n, lang)} of the time (${strict.precision.k} of ${strict.precision.n} flags), and every flag links to the official rule.`
            : `Cuando el revisor de reglas alertó, acertó el ${pct(strict.precision.k, strict.precision.n, lang)} de las veces (${strict.precision.k} de ${strict.precision.n} alertas), y cada alerta enlaza a la regla oficial.`}
        </p>
        <p>
          {en
            ? `That is from my second test: ${v2.cases} new real cases, scored once. A plain AI model was right ${pct(base.precision.k, base.precision.n, lang)} of the time there (${base.precision.k} of ${base.precision.n}), with no law link. In my smaller first test the two were about even on this. The story page works a different way (hybrid mode), and it was right ${pct(hybrid.precision.k, hybrid.precision.n, lang)} of the time. That was an older version of the app. The test at the top of this page is the one for the app as it is now.`
            : `Eso es de mi segunda prueba: ${v2.cases} casos reales nuevos, calificados una sola vez. Ahí un modelo de IA sin reglas acertó el ${pct(base.precision.k, base.precision.n, lang)} de las veces (${base.precision.k} de ${base.precision.n}), sin enlace a la ley. En mi primera prueba, más pequeña, los dos quedaron casi iguales en esto. La página de historias funciona de otra manera (modo híbrido) y acertó el ${pct(hybrid.precision.k, hybrid.precision.n, lang)} de las veces. Esa era una versión vieja de la app. La prueba de arriba es la de la app tal como está ahora.`}
        </p>
        <p>
          {en
            ? `Where it did worse: it misses a lot. It found ${strict.recall.k} of the ${strict.recall.n} labeled violations (${pct(strict.recall.k, strict.recall.n, lang)}). The plain AI model found ${base.recall.k} (${pct(base.recall.k, base.recall.n, lang)}). So if the app flags nothing, that does not mean nothing is wrong.`
            : `Donde salió peor: se le escapan muchas. Halló ${strict.recall.k} de las ${strict.recall.n} infracciones etiquetadas (${pct(strict.recall.k, strict.recall.n, lang)}). El modelo de IA sin reglas halló ${base.recall.k} (${pct(base.recall.k, base.recall.n, lang)}). Así que si la app no alerta nada, no quiere decir que todo esté bien.`}
        </p>
        <p>
          {en
            ? `What else the app adds: it says "can't tell" instead of guessing. When the age was not given in the first test, the plain AI model guessed a violation on ${proof.heldoutAgeNotStated?.baselineGuessed} of ${proof.heldoutAgeNotStated?.n} facts; the app asked for the age.`
            : `Qué más añade la app: dice "No puedo saberlo" en vez de adivinar. Cuando no se dio la edad en la primera prueba, el modelo sin reglas adivinó una infracción en ${proof.heldoutAgeNotStated?.baselineGuessed} de ${proof.heldoutAgeNotStated?.n} hechos; la app pidió la edad.`}
        </p>
      </div>
      <ProofResultsV2 lang={lang} />
      <h3 className="h3">{en ? "The first test (frozen Dec 19, 2026, earlier the same day)" : "La primera prueba (congelada el 19 de diciembre de 2026, más temprano ese día)"}</h3>
      <div className="read stack">
        <p>
          {en
            ? `The plain AI model found more of the violations than the app: ${ho.base.recall.k} of ${ho.base.recall.n} (${pct(ho.base.recall.k, ho.base.recall.n, lang)}) against ${ho.app.recall.k} of ${ho.app.recall.n} (${pct(ho.app.recall.k, ho.app.recall.n, lang)}). When they flagged something, both were right about as often (${pct(ho.app.precision.k, ho.app.precision.n, lang)} for the app, ${pct(ho.base.precision.k, ho.base.precision.n, lang)} for the plain AI model). So I do not claim the app finds more.`
            : `El modelo de IA sin reglas halló más infracciones que la app: ${ho.base.recall.k} de ${ho.base.recall.n} (${pct(ho.base.recall.k, ho.base.recall.n, lang)}) contra ${ho.app.recall.k} de ${ho.app.recall.n} (${pct(ho.app.recall.k, ho.app.recall.n, lang)}). Cuando alertaron, ambos acertaron casi igual (${pct(ho.app.precision.k, ho.app.precision.n, lang)} la app, ${pct(ho.base.precision.k, ho.base.precision.n, lang)} el modelo sin reglas). Por eso no afirmo que la app halle más.`}
        </p>
      </div>
      <SplitTable lang={lang} title={en ? "Held-out real cases (scored once)" : "Casos reales reservados (calificados una vez)"} note={en ? `${ho.cases} real cases.` : `${ho.cases} casos reales.`} app={ho.app} base={ho.base} />
      <SplitTable lang={lang} title={en ? "California real cases" : "Casos reales de California"} note={en ? `${ca.cases} of my 9 real California cases (the other one does not give an age).` : `${ca.cases} de mis 9 casos reales de California (el otro no da la edad).`} app={ca.app} base={ca.base} />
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
      <section className="stack read" aria-labelledby="proof-first-limits">
        <h3 id="proof-first-limits" className="h3">{en ? "What the first test does not show" : "Lo que la primera prueba no muestra"}</h3>
        <ul className="stack" style={{ paddingLeft: 20 }}>{limits.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="small muted">
          {en ? "Every miss and false alarm, with the reason, is in " : "Cada fallo y falsa alarma, con su razón, está en "}
          <a className="link" href={`${REPO_URL}/blob/next/docs/proof/RESULTS.md`}>docs/proof/RESULTS.md</a>.
        </p>
      </section>
        </div>
      </details>
      <PhotoListingResults lang={lang} />
    </div>
  );
}
