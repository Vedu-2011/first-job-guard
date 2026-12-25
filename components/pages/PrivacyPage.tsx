import type { Lang } from "@/lib/i18n";
import { REPO_URL } from "../Shell";
import { EraseButton } from "./EraseButton";
import { PRIVACY_COPY } from "./privacyCopy";
import { PageBody } from "./simple";

/** What the app does with a person's information, in plain words. Linked from the footer of every page. */
export function PrivacyPage({ lang }: { lang: Lang }) {
  const c = PRIVACY_COPY[lang];
  return (
    <PageBody lang={lang} path="/privacy">
      <div className="stack-20">
        <div>
          <h1 className="h1">{c.title}</h1>
          <p className="small muted">{c.updated}</p>
        </div>
        <section className="tint stack" aria-labelledby="short">
          <h2 id="short" className="h2">{c.shortTitle}</h2>
          {c.short.map((x) => <p key={x}>{x}</p>)}
        </section>
        {c.sections.map((s) => (
          <section key={s.id} className="stack-12" aria-labelledby={s.id}>
            <h2 id={s.id} className="h2">{s.title}</h2>
            {s.text?.map((x) => <p key={x}>{x}</p>)}
            {s.list && <ul className="stack" style={{ paddingLeft: 20 }}>{s.list.map((x) => <li key={x}>{x}</li>)}</ul>}
            {s.links?.map(([label, url]) => <p key={url}><a className="link" href={url}>{label}</a></p>)}
          </section>
        ))}
        <section className="stack-12" aria-labelledby="erase">
          <h2 id="erase" className="h2">{c.eraseTitle}</h2>
          <p>{c.eraseText}</p>
          <EraseButton label={c.eraseButton} ask={c.eraseAsk} done={c.erased} />
          {c.eraseMore.map((x) => <p key={x}>{x}</p>)}
        </section>
        <section className="stack-12" aria-labelledby="contact">
          <h2 id="contact" className="h2">{c.contactTitle}</h2>
          <p>{c.contact} <a className="link" href={`${REPO_URL}/issues`}>{c.contactLink}</a>{c.contactAfter}</p>
        </section>
      </div>
    </PageBody>
  );
}
