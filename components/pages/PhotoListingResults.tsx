import pl from "@/lib/photoListingResults.json";
import type { Lang } from "@/lib/i18n";
import { REPO_URL } from "../Shell";
import { withRange } from "./proofFormat";

const DOC = `${REPO_URL}/blob/next/docs/proof/PHOTO-AND-LISTINGS.md`;

/** The extension's one test on real job ads, misses first. Shown on /research and /extension. Numbers: scripts/proof/photo-listings.mjs. */
export function ListingResult({ lang }: { lang: Lang }) {
  const en = lang === "en";
  const { ads, caught, realFlags, falseAlarms, saidOk } = pl.listings;
  const never = saidOk === 0;
  return (
    <>
      <p>
        {en
          ? `It did badly in its first test. I ran it once on ${ads} real job ads. When it said "may break a rule", it was right on only ${withRange(realFlags, lang)}. The other ${falseAlarms} were false alarms.`
          : `Le fue mal en su primera prueba. La corrí una vez con ${ads} anuncios de trabajo reales. Cuando dijo "puede romper una regla", acertó solo en ${withRange(realFlags, lang)}. Las otras ${falseAlarms} fueron falsas alarmas.`}
      </p>
      <p>
        {en
          ? `Among the ads that really may break a rule, it caught ${withRange(caught, lang)}.${never ? ' It never said "Looks OK" on any ad, so it never cleared a job that was fine.' : ""}`
          : `Entre los anuncios que de verdad pueden romper una regla, halló ${withRange(caught, lang)}.${never ? ' Nunca dijo "Se ve bien" en ningún anuncio, así que tampoco aprobó un trabajo que estaba bien.' : ""}`}
      </p>
      <p>
        {en
          ? "Most false alarms came from one bug: it read a \"Google Drive\" button as a driving job. I fixed that and the other false alarms I found, though other uses of the word \"drive\" may still fool it. I have not tested the fixes on new ads yet, so I have no new score. Use a flag as a question to ask, not an answer."
          : "La mayoría de las falsas alarmas vino de un solo error: leyó un botón de \"Google Drive\" como un trabajo de manejar. Corregí eso y las otras falsas alarmas que encontré, aunque otros usos de la palabra \"drive\" todavía pueden engañarla. Todavía no he probado los arreglos con anuncios nuevos, así que no tengo un puntaje nuevo. Usa una alerta como una pregunta, no como una respuesta."}
      </p>
      <p className="small muted">
        {en ? "An AI wrote the answer key, not a labor lawyer, and at least one of its answers was wrong. The full write-up is in " : "Una IA escribió la clave de respuestas, no un abogado laboral, y al menos una respuesta estaba mal. El informe completo está en "}
        <a className="link" href={DOC}>docs/proof/PHOTO-AND-LISTINGS.md</a>.
      </p>
    </>
  );
}

/** Two smaller tests: the photo reader on made-up pictures, and the extension on real job ads. */
export function PhotoListingResults({ lang }: { lang: Lang }) {
  const en = lang === "en";
  const { pictures, right, wrong, cantTell, dutiesRight } = pl.photo;
  const dutiesWrong = dutiesRight.n - dutiesRight.k;
  return (
    <>
      <section className="stack-12" aria-labelledby="proof-photos">
        <div className="stack read">
          <h3 id="proof-photos" className="h3">{en ? "The photo test (Dec 23, 2026)" : "La prueba de fotos (23 de diciembre de 2026)"}</h3>
          <p>
            {en
              ? `I ran the photo reader once on ${pictures} made-up schedules and paystubs, with ${right.n} printed values to read.`
              : `Corrí el lector de fotos una vez con ${pictures} horarios y talones de pago inventados, con ${right.n} valores impresos para leer.`}
          </p>
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">{en ? "Answer" : "Respuesta"}</th>
                <th scope="col">{en ? "Printed values" : "Valores impresos"}</th>
              </tr>
            </thead>
            <tbody>
              <tr><td><b>{en ? "Right" : "Correctos"}</b></td><td className="tnum">{withRange(right, lang)}</td></tr>
              <tr><td><b>{en ? "Wrong" : "Incorrectos"}</b></td><td className="tnum">{withRange(wrong, lang)}</td></tr>
              <tr><td><b>{en ? "Can't tell" : "No puedo saberlo"}</b></td><td className="tnum">{withRange(cantTell, lang)}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="read">
          {en
            ? `It also read the job duty on each shift: ${withRange(dutiesRight, lang)} were right and ${dutiesWrong} were wrong. These pictures were drawn by code to look like phone photos. I have not scored real camera photos yet, and those may be harder to read.`
            : `También leyó la tarea de cada turno: ${withRange(dutiesRight, lang)} salieron bien y ${dutiesWrong} salieron mal. Un programa dibujó estas imágenes para que parecieran fotos de teléfono. Todavía no he calificado fotos de cámara reales, y esas pueden ser más difíciles de leer.`}
        </p>
        <p className="read">
          {en
            ? `All ${cantTell.k} "can't tell" answers were dates with no year. I changed how the reader handles those after this test, and I have not scored the new version.`
            : `Las ${cantTell.k} respuestas de "No puedo saberlo" eran fechas sin año. Después de esta prueba cambié cómo el lector maneja esas fechas, y todavía no he calificado la nueva versión.`}
        </p>
      </section>
      <section className="stack read" aria-labelledby="proof-listings">
        <h3 id="proof-listings" className="h3">{en ? "The job listing test (Chrome extension, Dec 23, 2026)" : "La prueba de anuncios de trabajo (extensión de Chrome, 23 de diciembre de 2026)"}</h3>
        <ListingResult lang={lang} />
      </section>
    </>
  );
}
