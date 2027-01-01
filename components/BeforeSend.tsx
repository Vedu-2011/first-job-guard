"use client";
import Link from "next/link";
import { useId } from "react";
import { href, t, type Lang } from "@/lib/i18n";
import { LINKS } from "@/lib/links";
import { PRESSURE_COPY, PRESSURE_SOURCES } from "./pages/pressureCopy";
import { BEFORE_SEND_COPY } from "./pages/beforeSendCopy";

/** Shared with all actionable drafts. Rights and limits stay verbatim with /pushed. */
export function BeforeSend({ lang, helpLink = true }: { lang: Lang; helpLink?: boolean }) {
  const c = BEFORE_SEND_COPY[lang];
  const p = PRESSURE_COPY[lang];
  const id = useId();
  return (
    <section className="tint stack-20" aria-labelledby={id} data-before-send>
      <h2 className="h3" id={id}>{c.title}</h2>
      <div className="stack-12 read">
        <h3 className="h3">{c.rights}</h3>
        <p>{p.punish[0]}</p>
        <p>{p.punish[1]}</p>
        <div className="stack">
          {p.punishSources.map(([label, key]) => <a key={key} className="text-link" href={PRESSURE_SOURCES[key]} target="_blank" rel="noopener noreferrer">{label}</a>)}
        </div>
        <h3 className="h3">{c.caution}</h3>
        <p>{c.risk} <a className="text-link" href={PRESSURE_SOURCES.rights} target="_blank" rel="noopener noreferrer">{p.punishSources[0][0]}</a></p>
        <p>{c.keep}</p>
        <h3 className="h3">{c.help}</h3>
        <p><a className="text-link" href="tel:+18664879243">{p.callButton}</a>{" — "}<a className="text-link" href={LINKS.whdComplaint} target="_blank" rel="noopener noreferrer">{c.phoneSource}</a></p>
        <p><a className="text-link" href={LINKS.stateOffices} target="_blank" rel="noopener noreferrer">{p.stateOffice}</a></p>
        {helpLink && <p><Link className="text-link" href={href(lang, "/pushed")}>{c.more}</Link></p>}
        <p className="small">{c.nothingSent} {t(lang).disclaimer}</p>
      </div>
    </section>
  );
}
