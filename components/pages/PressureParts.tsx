"use client";
import { useState, type ReactNode } from "react";
import { useHydrated, useProfile } from "@/lib/client/store";
import { t, type Lang } from "@/lib/i18n";
import { Copy, Message } from "../Icons";
import { CA_SHEET_CONFIRMED, PRESSURE_COPY, PRESSURE_SOURCES } from "./pressureCopy";

/** A jump within this page. The browser does it: the smooth scroller (Lenis, listening on window) would add its own scroll on top and overshoot. */
export function JumpLink({ to, className = "choice", children }: { to: string; className?: string; children: ReactNode }) {
  return <a className={className} href={`#${to}`} onClick={(e) => e.stopPropagation()}>{children}</a>;
}

/** A text the teen can copy or open in their own messages app. Nothing is sent from here. */
export function ScriptCard({ lang, text, name }: { lang: Lang; text: string; name: string }) {
  const c = PRESSURE_COPY[lang];
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <figure className="draft-card pushed-script" aria-label={`${c.textLabel}: ${name}`}>
      <figcaption className="h3">{c.textLabel}</figcaption>
      <p className="draft-text">{text}</p>
      <p className="small muted">{c.fillIn}</p>
      <div className="pushed-btns">
        <button className="btn btn-sm btn-ink" onClick={copy}><Copy />{state === "copied" ? c.copied : c.copy}</button>
        <a className="btn btn-sm btn-ghost" href={`sms:?&body=${encodeURIComponent(text)}`}><Message />{c.sms}</a>
      </div>
      <p className={state === "failed" ? "small" : "sr-only"} role="status">{state === "copied" ? c.copied : state === "failed" ? c.copyFailed : ""}</p>
    </figure>
  );
}

/** Only for someone who told the app they work in California, and only once the law page has been checked. */
export function CaliforniaSheet({ lang }: { lang: Lang }) {
  const c = PRESSURE_COPY[lang];
  const hydrated = useHydrated();
  const profile = useProfile();
  const inCA = profile?.state === "CA" || !!profile?.also_states?.includes("CA");
  if (!CA_SHEET_CONFIRMED || !hydrated || !inCA) return null;
  return (
    <div className="tint stack">
      <p><b>{c.caSheet}</b></p>
      <a className="src-chip" href={PRESSURE_SOURCES.caSheet} target="_blank" rel="noopener noreferrer">{c.caSource}</a>
    </div>
  );
}

/** "Before your shift" appears once the teen says the boss is family. The answer isn't saved. "For parents" always shows. */
export function FamilyCards({ lang }: { lang: Lang }) {
  const c = PRESSURE_COPY[lang];
  const [family, setFamily] = useState<boolean | null>(null);
  return (
    <div className="stack-20">
      <div className="stack-12">
        <p id="family-q">{c.familyQ}</p>
        <div className="seg pushed-seg" role="group" aria-labelledby="family-q">
          <button aria-pressed={family === true} onClick={() => setFamily(true)}>{c.yes}</button>
          <button aria-pressed={family === false} onClick={() => setFamily(false)}>{c.no}</button>
        </div>
      </div>
      <div className="pushed-family">
        <div aria-live="polite">
          {family && (
            <section className="tint stack-12" aria-labelledby="teen-title">
              <h3 className="h3" id="teen-title">{c.teenTitle}</h3>
              {c.teen.map((line) => <p key={line}>{line}</p>)}
              <p className="small">{c.familyRules}</p>
            </section>
          )}
        </div>
        <section className="card stack-12" aria-labelledby="parent-title">
          <h3 className="h3" id="parent-title">{c.parentTitle}</h3>
          <p>{c.parent}</p>
        </section>
      </div>
      <p className="small muted read">{c.research} {c.safetyNote} {t(lang).disclaimer}</p>
    </div>
  );
}
