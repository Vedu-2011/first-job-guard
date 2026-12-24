"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { Profile } from "@/lib/schema";
import type { PaystubRead, ReadError } from "@/lib/schema/read";
import { checkPaystub, type PaystubResult } from "@/lib/rules";
import { fmtMoney } from "@/lib/rules/format";
import { loadSampleAsking, savePaystub, useHydrated, useIsSample, usePaystub, useProfile, useShifts } from "@/lib/client/store";
import { readPhoto } from "@/lib/client/photo";
import { href, t, type Lang } from "@/lib/i18n";
import { readErrorText } from "@/lib/i18n/readError";
import { PaystubForm } from "../PaystubForm";
import { VerdictChip } from "../VerdictChip";
import { FindingBlock } from "../FindingBlock";
import { Camera, Upload } from "../Icons";

type Phase = { k: "auto" } | { k: "pick" } | { k: "reading" } | { k: "review"; read: PaystubRead; demo: boolean } | { k: "edit"; /** typing a new stub: the tips answer of the old one does not carry over */ fresh?: boolean } | { k: "error"; error: ReadError };

/** Adults (no profile yet) get federal rules only; the adult wage rules are the same. */
const ADULT_FALLBACK: Profile = { age_band: "18+", state: "", school_in_session: false };

export function PaystubView({ lang }: { lang: Lang }) {
  const d = t(lang);
  const c = d.camera;
  const hydrated = useHydrated();
  const stub = usePaystub();
  const profile = useProfile();
  const shifts = useShifts();
  const isSample = useIsSample();
  const [phase, setPhase] = useState<Phase>({ k: "auto" });
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const result = useMemo<PaystubResult | "error" | null>(() => {
    if (!stub) return null;
    try {
      return checkPaystub(profile ?? ADULT_FALLBACK, stub, shifts.length ? shifts : undefined);
    } catch {
      return "error";
    }
  }, [stub, profile, shifts]);

  if (!hydrated) return <div className="skeleton" aria-hidden="true" style={{ height: 200 }} />;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setPhase({ k: "reading" });
    const res = await readPhoto<PaystubRead>("/api/read-paystub", file);
    if (!res.ok) return setPhase({ k: "error", error: res.error });
    if (!res.data.readable) return setPhase({ k: "error", error: "unreadable" });
    setPhase({ k: "review", read: res.data, demo: res.demo });
  };
  const saved = (p: Parameters<typeof savePaystub>[0]) => { savePaystub(p); setPhase({ k: "auto" }); };

  const showResult = phase.k === "auto" && result && result !== "error";
  const showPick = phase.k === "pick" || phase.k === "reading" || phase.k === "error" || (phase.k === "auto" && !result);

  return (
    <div className="stack-20">
      <div className="page-head">
        {isSample && stub && <p><span className="sample">{d.sampleTag}</span></p>}
        <h1 className="h1">{d.paystub.title}</h1>
        <p className="muted">{d.paystub.adults}</p>
      </div>

      {result === "error" && phase.k === "auto" && <p className="banner" role="alert">{d.errors.generic}</p>}

      {showResult && <ResultView lang={lang} r={result} onTips={(tips) => stub && savePaystub({ ...stub, tips })} onEdit={() => setPhase({ k: "edit" })} onNew={() => setPhase({ k: "pick" })} />}

      {phase.k === "review" && (
        <div className="stack-12">
          <h2 className="h2">{c.readTitle}</h2>
          <p>{c.readHint}</p>
          <p className="small muted" role="status">{c.notSaved}</p>
          {phase.demo && <p className="banner">{c.demo}</p>}
          <PaystubForm lang={lang} read={phase.read} onSave={saved} onCancel={() => setPhase({ k: "pick" })} />
        </div>
      )}
      {phase.k === "edit" && <PaystubForm lang={lang} initial={phase.fresh && stub ? { ...stub, tips: undefined } : stub} onSave={saved} onCancel={() => setPhase({ k: "auto" })} />}

      {showPick && (
        <div className="split">
          <div className="camera">
            <p className="h3" style={{ color: "var(--vest)" }}>{c.promise}</p>
            <p className="small">{c.notSaved}</p>
            <div className="frame" aria-hidden={phase.k !== "reading"}>
              <i /><i /><i /><i />
              {phase.k === "reading" ? <p role="status" className="h3">{c.reading}</p> : <p>{c.frameHint}</p>}
            </div>
            {phase.k === "error" && (
              <div className="banner" role="alert" style={{ color: "var(--ink)" }}>
                <p>{readErrorText(phase.error, c)}</p>
                {phase.error === "unreadable" && <p className="small" style={{ fontWeight: 400 }}>{c.unreadableText}</p>}
              </div>
            )}
            <div className="btn-row on-vest">
              <button className="btn btn-vest" disabled={phase.k === "reading"} onClick={() => camRef.current?.click()}><Camera />{c.take}</button>
              <button className="btn btn-white" disabled={phase.k === "reading"} onClick={() => fileRef.current?.click()}><Upload />{c.upload}</button>
            </div>
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
          <div className="side">
            <button className="btn btn-white" onClick={() => setPhase({ k: "edit", fresh: true })}>{c.type}</button>
            <button className="btn btn-ghost" onClick={() => { if (loadSampleAsking(d.home.sampleReplaces)) setPhase({ k: "auto" }); }}>{d.paystub.trySample}</button>
            {!profile && <Link className="btn btn-ghost" href={href(lang, "/start")}>{d.shifts.setProfile}</Link>}
          </div>
        </div>
      )}
    </div>
  );
}

function ResultView({ lang, r, onTips, onEdit, onNew }: { lang: Lang; r: PaystubResult; onTips: (a: "yes" | "no") => void; onEdit: () => void; onNew: () => void }) {
  const d = t(lang);
  const headline = r.owed > 0 ? d.paystub.owed(fmtMoney(r.owed)) : r.adds_up ? d.paystub.adds : d.paystub.unsure;
  const flagged = r.findings.filter((f) => f.verdict !== "ok");
  return (
    <div className="two-col">
      <div className="stack-20">
        <div className={r.owed > 0 ? "stat" : "tint"} style={r.owed > 0 ? { marginTop: 0 } : undefined}>
          <p className={r.owed > 0 ? "num tnum" : "h1"} style={r.owed > 0 ? { fontSize: "clamp(36px, 9vw, 64px)" } : undefined} aria-live="polite">{headline}</p>
          {r.adds_up && r.verdict !== "ok" ? <p>{d.paystub.addsNote}</p> : <VerdictChip v={r.verdict} lang={lang} />}
        </div>
        {r.tips && (
          <div className="stack">
            <h2 className="h3" id="tips-q">{d.paystub.tipsAsk}</h2>
            <p>{d.paystub.tipsWhy}</p>
            <div className="seg" role="group" aria-labelledby="tips-q" style={{ justifySelf: "start" }}>
              <button type="button" aria-pressed={r.tips === "yes"} onClick={() => onTips("yes")}>{d.paystub.tipsYes}</button>
              <button type="button" aria-pressed={r.tips === "no"} onClick={() => onTips("no")}>{d.paystub.tipsNo}</button>
            </div>
          </div>
        )}
        <p className="small muted read">{d.disclaimer}</p>
        <div className="tbl-wrap"><table className="tbl tbl-pay">
          <caption className="label" style={{ textAlign: "left" }}>{d.paystub.period}</caption>
          <thead>
            <tr><th scope="col">&nbsp;</th><th scope="col">{d.paystub.stub}</th><th scope="col">{d.paystub.should}</th><th scope="col"><span className="sr-only">Verdict</span></th></tr>
          </thead>
          <tbody>
            {r.lines.map((l, i) => (
              <tr key={`${l.key}-${i}`}>
                <th scope="row" className="row-h">{lang === "en" ? l.label : l.label_es}</th>
                <td className="tnum" data-label={d.paystub.stub}>{l.stub}</td>
                <td className="tnum" data-label={d.paystub.should}>{l.should ?? "—"}</td>
                <td><VerdictChip v={l.verdict} lang={lang} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="stack-12">
          {[...flagged, ...r.notes].map((f, i) => <FindingBlock key={`${f.rule_id}-${i}`} f={f} lang={lang} chip />)}
        </div>
      </div>
      <div className="side">
        {r.verdict !== "ok" && <Link className="btn btn-ink" href={href(lang, "/act")}>{d.shifts.actCta}</Link>}
        <button className="btn btn-white" onClick={onEdit}>{d.paystub.fix}</button>
        <button className="btn btn-ghost" onClick={onNew}>{d.home.ctaPaystub}</button>
      </div>
    </div>
  );
}
