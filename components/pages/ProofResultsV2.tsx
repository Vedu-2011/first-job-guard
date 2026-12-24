import v2 from "@/lib/proofResultsV2.json";
import type { Lang } from "@/lib/i18n";
import { REPO_URL } from "../Shell";
import { pct, withRange, type Side } from "./proofFormat";

function Row({ name, s, lang }: { name: string; s: Side; lang: Lang }) {
  return (
    <tr>
      <td data-label={lang === "en" ? "Who" : "Quién"}><b>{name}</b></td>
      <td className="tnum">{withRange(s.recall, lang)}</td>
      <td className="tnum">{withRange(s.precision, lang)}</td>
    </tr>
  );
}

/** The fresh second test. Numbers come from lib/proofResultsV2.json (written by scripts/score-v2.mjs); no "more accurate" claim is made here because the run does not support one. */
export function ProofResultsV2({ lang }: { lang: Lang }) {
  const en = lang === "en";
  const { base, strict, hybrid } = v2;
  const title = en ? "The second test: 62 brand-new cases, scored once" : "La segunda prueba: 62 casos nuevos, calificados una vez";
  const best = en
    ? [
        `The rule table (checks the law line by line): when it flags something it is right ${pct(strict.precision.k, strict.precision.n, lang)} of the time, and every flag links to the official rule. It finds fewer violations, because many real cases use wording it cannot turn into a rule check.`,
        `The plain AI model: it found the most violations. But it was right less often when it flagged something (${pct(base.precision.k, base.precision.n, lang)}), it gives no law link, and when the age was missing it guessed a violation on ${v2.ageNotStated.baselineGuessed} of ${v2.ageNotStated.n} facts. The app asked for the age.`,
        "Hybrid mode (the AI reads your story, and the code checks each thing it finds): it lets you type your situation in your own words. It did not find more than the table in this test. What it adds is the free-text way in, not better accuracy.",
      ]
    : [
        `La tabla de reglas (revisa la ley línea por línea): cuando alerta, acierta el ${pct(strict.precision.k, strict.precision.n, lang)} de las veces, y cada alerta enlaza a la regla oficial. Halla menos infracciones, porque muchos casos reales usan palabras que no puede convertir en una revisión de reglas.`,
        `El modelo de IA sin reglas: halló más infracciones. Pero acertó menos cuando alertó (${pct(base.precision.k, base.precision.n, lang)}), no da enlace a la ley, y cuando faltaba la edad adivinó una infracción en ${v2.ageNotStated.baselineGuessed} de ${v2.ageNotStated.n} hechos. La app pidió la edad.`,
        "El modo híbrido (la IA lee tu historia y el código revisa cada cosa que encuentra): te deja escribir tu situación con tus palabras. En esta prueba no halló más que la tabla. Lo que añade es la entrada de texto libre, no más precisión.",
      ];
  return (
    <section className="stack-12" aria-labelledby="proof-v2">
      <div className="tint stack read">
        <h3 id="proof-v2" className="h3">{title}</h3>
        <p>
          {en
            ? `After the first test I froze a second, new set: ${v2.cases} real cases from the U.S. Department of Labor and Minnesota (frozen Dec 19, 2026, a few hours after the first set). I scored it one time. I did not change the labels, the scoring rules or the test code after I saw the numbers.`
            : `Después de la primera prueba congelé un segundo conjunto nuevo: ${v2.cases} casos reales del Departamento de Trabajo de EE. UU. y de Minnesota (congelado el 19 de diciembre de 2026, unas horas después del primero). Lo califiqué una sola vez. No cambié las etiquetas, las reglas de calificación ni el código de la prueba después de ver los números.`}
        </p>
        <p>
          {en
            ? `${v2.factsWithAge} facts had an age written down, with ${base.recall.n} labeled violations among them. The plain AI model found the most of those: ${withRange(base.recall, lang)}. The rule table found ${withRange(strict.recall, lang)}. Hybrid mode found ${withRange(hybrid.recall, lang)}. So on this set I do not claim the app is more accurate. It is not.`
            : `${v2.factsWithAge} hechos tenían una edad escrita, con ${base.recall.n} infracciones etiquetadas entre ellos. El modelo de IA sin reglas halló más de esas: ${withRange(base.recall, lang)}. La tabla de reglas halló ${withRange(strict.recall, lang)}. El modo híbrido halló ${withRange(hybrid.recall, lang)}. Así que en este conjunto no afirmo que la app sea más precisa. No lo es.`}
        </p>
      </div>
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
            <Row name={en ? "Plain AI model" : "Modelo de IA sin reglas"} s={base} lang={lang} />
            <Row name={en ? "App: rule table only" : "App: solo la tabla de reglas"} s={strict} lang={lang} />
            <Row name={en ? "App: hybrid mode" : "App: modo híbrido"} s={hybrid} lang={lang} />
          </tbody>
        </table>
      </div>
      <section className="stack read" aria-label={en ? "What each one does best" : "En qué es mejor cada uno"}>
        <h4 className="h3">{en ? "What each one does best" : "En qué es mejor cada uno"}</h4>
        <ul className="stack" style={{ paddingLeft: 20 }}>{best.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="small muted">
          {en
            ? "The range is the 95% Wilson interval. Cases from the same press release are not independent, so the real range is wider. Every real case is a violation, so this test cannot show false alarms. I ran each thing once. One AI made the labels and a person has not checked them. The app's code changed a little between the first test and this one (new rules and multi-state cases), so the two tests are not the same app. "
            : "El rango es el intervalo de Wilson al 95%. Los casos del mismo comunicado no son independientes, así que el rango real es más amplio. Todos los casos reales son infracciones, así que esta prueba no puede mostrar falsas alarmas. Corrí cada cosa una sola vez. Una IA hizo las etiquetas y ninguna persona las ha revisado. El código de la app cambió un poco entre la primera prueba y esta (reglas nuevas y casos de varios estados), así que las dos pruebas no se hicieron con la misma app. "}
          <a className="link" href={`${REPO_URL}/blob/next/docs/proof/RESULTS-V2.md`}>docs/proof/RESULTS-V2.md</a>.
        </p>
      </section>
    </section>
  );
}
