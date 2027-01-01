"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Finding, Profile } from "@/lib/schema";
import { checkPaystub, checkShifts } from "@/lib/rules";
import { buildDraft, draftSubject, flagged, type DraftKind, type Tone } from "@/lib/drafts";
import { LINKS } from "@/lib/links";
import { useHydrated, usePaystub, useProfile, useShifts } from "@/lib/client/store";
import { href, t, type Lang } from "@/lib/i18n";
import { Copy, Mail, Message, Share } from "../Icons";
import { FindingBlock } from "../FindingBlock";
import { BeforeSend } from "../BeforeSend";
import { BEFORE_SEND_COPY } from "./beforeSendCopy";
import { PushedLink } from "../PushedLink";

const KINDS = ["manager", "office", "save"] as const;
const ADULT: Profile = { age_band: "18+", state: "", school_in_session: false };

function useFindings() {
  const profile = useProfile();
  const shifts = useShifts();
  const stub = usePaystub();
  return useMemo(() => {
    const out: Finding[] = [];
    let owed = 0;
    try {
      if (profile && shifts.length) {
        const r = checkShifts(profile, shifts);
        // The "13 or younger" note is a profile-level "may break", so it belongs in the message too.
        out.push(...r.findings, ...r.notes.filter((n) => n.verdict === "may_break"));
      }
      if (stub) {
        const p = checkPaystub(profile ?? ADULT, stub, shifts.length ? shifts : undefined);
        out.push(...p.findings);
        owed = p.owed;
      }
    } catch {
      /* bad stored data: show the empty state */
    }
    return { profile, findings: out, owed, employer: stub?.employer };
  }, [profile, shifts, stub]);
}

/** Drafts a message. The person edits, copies and sends it. The app never sends or submits anything. */
export function ActView({ lang }: { lang: Lang }) {
  const d = t(lang);
  const a = d.act;
  const c = BEFORE_SEND_COPY[lang];
  const hydrated = useHydrated();
  const input = useFindings();
  const [kind, setKind] = useState<DraftKind | null>(null);
  const [tone, setTone] = useState<Tone>("friendly");
  const [draftLang, setDraftLang] = useState<Lang>(lang);
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);

  if (!hydrated) return <div className="skeleton" aria-hidden="true" style={{ height: 200 }} />;
  const items = flagged(input.findings);
  if (!items.length) {
    return (
      <div className="stack-20">
        <h1 className="h1">{a.nothing}</h1>
        <p>{a.nothingText}</p>
        <div className="btn-row row-lg">
          <Link className="btn btn-ink" href={href(lang, "/shifts")}>{d.home.ctaShifts}</Link>
          <Link className="btn btn-white" href={href(lang, "/paystub")}>{d.home.ctaPaystub}</Link>
        </div>
      </div>
    );
  }

  const generated = buildDraft(kind ?? "save", tone, draftLang, input);
  const text = edited ?? generated;
  const reset = () => { setEdited(null); setCopied(false); setDownloadFailed(false); };
  const subject = encodeURIComponent(draftSubject(kind ?? "save", draftLang));
  const body = encodeURIComponent(text);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text });
    } catch {
      /* person closed the share sheet */
    }
  };
  const download = () => {
    try {
      const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "first-job-guard-facts.txt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloadFailed(false);
    } catch {
      setDownloadFailed(true);
    }
  };
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div className="two-col">
      <div className="stack-20">
        <h1 className="h1">{a.title}</h1>
        <BeforeSend lang={lang} />
        <div className="stack-12" role="group" aria-label={a.title}>
          {KINDS.map((k) => (
            <button key={k} className="choice" aria-pressed={kind === k} onClick={() => { setKind(k); reset(); }}>
              <span>{c[k]}</span>
            </button>
          ))}
        </div>
        <details>
          <summary>{c.school}</summary>
          <button className="choice" aria-pressed={kind === "school"} onClick={() => { setKind("school"); reset(); }}>{a.choices[2][0]}</button>
        </details>
        {kind && <>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <div className="seg" role="group" aria-label={a.toneLabel}>
            {(["friendly", "facts"] as const).map((x) => (
              <button key={x} aria-pressed={tone === x} onClick={() => { setTone(x); reset(); }}>{x === "friendly" ? a.friendly : a.facts}</button>
            ))}
          </div>
          <div className="seg" role="group" aria-label={a.langLabel}>
            {(["en", "es"] as const).map((x) => (
              <button key={x} lang={x} aria-pressed={draftLang === x} onClick={() => { setDraftLang(x); reset(); }}>{x === "en" ? "English" : "Español"}</button>
            ))}
          </div>
        </div>
        {kind === "office" && <p className="h3">{a.filled}</p>}
        <div className="field">
          <label htmlFor="draft">{a.draftLabel}</label>
          <textarea id="draft" className="draft" lang={draftLang} value={text} onChange={(e) => { setEdited(e.target.value); setCopied(false); }} />
        </div>
        <div className="btn-row">
          <button className="btn btn-ink" onClick={copy}><Copy />{copied ? a.copied : a.copy}</button>
          <span className="sr-only" role="status">{copied ? a.copied : ""}</span>
          {kind === "manager" && <a className="btn btn-white" href={`sms:?&body=${body}`}><Message />{a.sms}</a>}
          {kind !== "office" && kind !== "save" && <a className="btn btn-white" href={`mailto:?subject=${subject}&body=${body}`}><Mail />{a.email}</a>}
          {kind === "office" && (
            <>
              <a className="btn btn-white" href={LINKS.whdComplaint} target="_blank" rel="noopener noreferrer">{a.openForm} ↗</a>
              <a className="btn btn-ghost" href={LINKS.stateOffices} target="_blank" rel="noopener noreferrer">{a.findOffice} ↗</a>
              <p className="small muted">{a.whdName}: {LINKS.whdPhone}</p>
            </>
          )}
          {kind === "save" && <button className="btn btn-white" onClick={download}>{c.download}</button>}
          {kind !== "save" && canShare && <button className="btn btn-ghost" onClick={share}><Share />{a.share}</button>}
        </div>
        {kind === "save" && <p>{c.saveHelp}</p>}
        {downloadFailed && <p role="status">{c.downloadFailed}</p>}
        <div className="you-send">
          <p className="h3">{a.youSend}</p>
          <p className="small">{a.notAdvice} {a.parent}.</p>
        </div>
        </>}
      </div>
      <aside className="side" aria-label={a.findingsLabel}>
        {items.map((f, i) => <FindingBlock key={`${f.rule_id}-${i}`} f={f} lang={lang} chip />)}
        {items.some((f) => f.verdict === "may_break") && <PushedLink lang={lang} />}
      </aside>
    </div>
  );
}
