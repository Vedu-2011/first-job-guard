import { BeforeSend } from "../BeforeSend";
import Link from "next/link";
import { LINKS } from "@/lib/links";
import { href, type Lang } from "@/lib/i18n";
import { PageBody } from "./simple";
import { CaliforniaSheet, FamilyCards, JumpLink, ScriptCard } from "./PressureParts";
import { PRESSURE_COPY, PRESSURE_SOURCES } from "./pressureCopy";
import "./pressure.css";

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

/** Help for a teen who is pushed to work too long, off the clock or through breaks. Works with no profile and no AI. */
export function PressurePage({ lang }: { lang: Lang }) {
  const c = PRESSURE_COPY[lang];
  return (
    <PageBody lang={lang} path="/pushed" wide>
      <div className="pushed">
        <div className="page-head read">
          <h1 className="h1">{c.title}</h1>
          <p>{c.lead}</p>
        </div>
        <BeforeSend lang={lang} helpLink={false} />
        <nav className="stack-12 read" aria-labelledby="pick-title">
          <h2 className="h3" id="pick-title">{c.pickTitle}</h2>
          {c.situations.map((s) => <JumpLink key={s.id} to={s.id}>{s.pick}</JumpLink>)}
          <p><JumpLink to="together" className="text-link">{c.fromHome}</JumpLink></p>
        </nav>

        {c.situations.map((s) => (
          <section key={s.id} id={s.id} className="pushed-case" aria-labelledby={`${s.id}-title`}>
            <div className="stack-20">
              <h2 className="h2" id={`${s.id}-title`}>{s.title}</h2>
              <div className="stack-12">
                <p>{s.rule}</p>
                {s.sources.map(([words, page]) => <a key={page} className="src-chip" href={PRESSURE_SOURCES[page]} {...ext}>{words}</a>)}
              </div>
              <ul className="pushed-list">{s.steps.map((x) => <li key={x}>{x}</li>)}</ul>
              <p><Link className="text-link" href={href(lang, s.tool[1])}>{s.tool[0]}</Link></p>
            </div>
            <ScriptCard lang={lang} text={s.script} name={s.title} />
          </section>
        ))}

        <section className="ink-block pushed-call" aria-labelledby="punish-title" data-dark>
          <div className="stack-12">
            <h2 className="h2" id="punish-title">{c.punishTitle}</h2>
            {c.punish.map((p) => <p key={p}>{p}</p>)}
            {c.punishSources.map(([words, page]) => <p key={page}><a className="text-link" href={PRESSURE_SOURCES[page]} {...ext}>{words}</a></p>)}
          </div>
          <div className="stack-12">
            <h2 className="h2">{c.callTitle}</h2>
            <p>{c.call}</p>
            <a className="btn btn-vest" href={`tel:+${LINKS.whdPhone.replace(/-/g, "")}`}>{c.callButton}</a>
            <p><a className="text-link" href={LINKS.whdComplaint} {...ext}>{c.complaint}</a></p>
            <p>{c.callState}</p>
            <p><a className="text-link" href={LINKS.stateOffices} {...ext}>{c.stateOffice}</a></p>
          </div>
        </section>

        <section id="together" className="stack-20 read pushed-jump" aria-labelledby="together-title">
          <h2 className="h2" id="together-title">{c.togetherTitle}</h2>
          <dl className="pushed-who">
            {c.together.map(([who, why]) => <div key={who}><dt>{who}</dt><dd>{why}</dd></div>)}
          </dl>
          <CaliforniaSheet lang={lang} />
        </section>

        <section className="stack-20" aria-labelledby="family-title">
          <h2 className="h2" id="family-title">{c.familyTitle}</h2>
          <FamilyCards lang={lang} />
        </section>
      </div>
    </PageBody>
  );
}
