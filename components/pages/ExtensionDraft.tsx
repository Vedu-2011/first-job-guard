"use client";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { checkListing } from "@/lib/listing/check";
import { decodeCheck } from "@/lib/listing/share";
import { buildQuestions } from "@/lib/listing/questions";
import { translateCite } from "@/lib/rules/live/adapt";
import { href, t, type Lang } from "@/lib/i18n";
import { Copy, Mail } from "../Icons";
import { VerdictChip } from "../VerdictChip";
import { PushedLink } from "../PushedLink";
import { BeforeSend } from "../BeforeSend";
import { DRAFT_COPY } from "./extensionCopy";

const onHash = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };
const readHash = () => window.location.hash.replace(/^#/, "");
const serverHash = () => null;

/**
 * The extension sends the facts it found (never the listing text or title) after the "#", so they stay in the browser.
 * This page checks them again and drafts the questions.
 */
export function ExtensionDraft({ lang }: { lang: Lang }) {
  const c = DRAFT_COPY[lang];
  const d = t(lang);
  const query = useSyncExternalStore(onHash, readHash, serverHash);
  const data = useMemo(() => {
    if (query === null) return undefined;
    const shared = decodeCheck(query, lang);
    if (!shared) return null;
    const result = checkListing(shared.facts, shared.profile);
    return { result, text: buildQuestions(result, shared.profile, lang) };
  }, [query, lang]);
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (data === undefined) return <div className="skeleton" aria-hidden="true" style={{ height: 200 }} />;
  if (!data) {
    return (
      <div className="stack-20">
        <h1 className="h1">{c.noLink}</h1>
        <p>{c.noLinkText}</p>
        <div className="btn-row"><Link className="btn btn-ink" href={href(lang, "/extension")}>{c.getIt}</Link></div>
      </div>
    );
  }
  const text = edited ?? data.text;
  const items = data.result.items.filter((i) => i.verdict !== "ok");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="two-col">
      <div className="stack-20">
        <h1 className="h1">{c.title}</h1>
        <p>{c.intro}</p>
        <BeforeSend lang={lang} />
        <div className="field">
          <label htmlFor="draft">{c.label}</label>
          <textarea id="draft" className="draft" value={text} onChange={(e) => { setEdited(e.target.value); setCopied(false); }} />
        </div>
        <div className="btn-row">
          <button className="btn btn-ink" onClick={copy}><Copy />{copied ? c.copied : c.copy}</button>
          <span className="sr-only" role="status">{copied ? c.copied : ""}</span>
          <a className="btn btn-white" href={`mailto:?subject=${encodeURIComponent(c.subject)}&body=${encodeURIComponent(text)}`}><Mail />{c.email}</a>
        </div>
        <div className="you-send">
          <p className="h3">{c.youSend}</p>
          <p className="small">{d.disclaimer}</p>
        </div>
      </div>
      <aside className="side" aria-label={c.found}>
        <h2 className="h3">{c.found}</h2>
        <VerdictChip v={data.result.verdict} lang={lang} />
        {items.map((i) => (
          <div key={`${i.rule_id}-${i.topic}-${i.text.en}`} className={`finding fill-${i.verdict}`}>
            <p className="what">{i.text[lang]}</p>
            <p className="small">{i.why[lang]}</p>
            {i.url && (
              <a className="src-chip" href={i.url} target="_blank" rel="noopener noreferrer">{i.cite.includes(" · ") ? `${d.readLaw} · ${translateCite(i.cite, lang)}` : d.readLaw}</a>
            )}
          </div>
        ))}
        {data.result.verdict === "may_break" && <PushedLink lang={lang} />}
      </aside>
    </div>
  );
}
