"use client";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { href, t, type Lang } from "@/lib/i18n";
import { useHydrated } from "@/lib/client/store";
import { hasReadBeforeSend, rememberBeforeSend } from "@/lib/client/beforeSend";
import { LINKS } from "@/lib/links";
import { PRESSURE_COPY, PRESSURE_SOURCES } from "./pages/pressureCopy";
import { BEFORE_SEND_COPY } from "./pages/beforeSendCopy";

/** Shared with all actionable drafts. Rights and limits stay verbatim with /pushed. */
export function BeforeSend({ lang, helpLink = true }: { lang: Lang; helpLink?: boolean }) {
  const c = BEFORE_SEND_COPY[lang];
  const p = PRESSURE_COPY[lang];
  const id = useId();
  const hydrated = useHydrated();
  const [visit] = useState(() => ({ lang, read: hasReadBeforeSend(lang) }));
  const [expanded, setExpanded] = useState(false);
  const full = !hydrated || visit.lang !== lang || !visit.read || expanded;
  // Record only after the notice is rendered. Keep the first visit expanded.
  useEffect(() => { rememberBeforeSend(lang); }, [lang]);
  return (
    <section className="tint stack-20" aria-labelledby={id} data-before-send>
      <div className="btn-row">
        <h2 className="h3" id={id}>{c.title}</h2>
        {!full && <button className="btn btn-sm btn-ghost" aria-expanded={false} aria-controls={`${id}-body`} onClick={() => setExpanded(true)}>{c.again}</button>}
      </div>
      <div className="stack-12 read" id={`${id}-body`} hidden={!full} style={full ? undefined : { display: "none" }}>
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
        {visit.read && expanded && <button className="btn btn-sm btn-ghost" aria-expanded={true} aria-controls={`${id}-body`} onClick={() => setExpanded(false)}>{c.read}</button>}
      </div>
    </section>
  );
}
