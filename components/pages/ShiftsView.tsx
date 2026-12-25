"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { checkShifts, type ShiftResult } from "@/lib/rules";
import { weekHeadline } from "@/lib/rules/weekHeadline";
import { addShift, clearAll, loadSampleAsking, removeShift, saveShifts, useHydrated, useIsSample, useProfile, useShifts } from "@/lib/client/store";
import { href, t, type Lang } from "@/lib/i18n";
import { ShiftCard } from "../ShiftCard";
import { ShiftForm } from "../ShiftForm";
import { WeekStrip } from "../WeekStrip";
import { FixWeek } from "../fixweek/FixWeek";
import { FindingBlock } from "../FindingBlock";
import { Camera, Plus } from "../Icons";
import { PushedLink } from "../PushedLink";
import { VerdictChip } from "../VerdictChip";

/** The shift log: everything is checked on this device, nothing is uploaded. */
export function ShiftsView({ lang }: { lang: Lang }) {
  const d = t(lang);
  const hydrated = useHydrated();
  const profile = useProfile();
  const shifts = useShifts();
  const isSample = useIsSample();
  const [adding, setAdding] = useState(false);

  const result = useMemo<ShiftResult | "error" | null>(() => {
    if (!profile || !shifts.length) return null;
    try {
      return checkShifts(profile, shifts);
    } catch {
      return "error";
    }
  }, [profile, shifts]);

  if (!hydrated) return <div className="skeleton" aria-hidden="true" style={{ height: 200 }} />;

  const head = (
    <div className="page-head">
      {isSample && <p><span className="sample">{d.sampleTag}</span></p>}
      <h1 className="h1">{isSample ? d.shifts.mayaTitle : d.shifts.title}</h1>
      {result && result !== "error" && (
        <p aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="small muted">{d.shifts.overall}</span> <VerdictChip v={result.verdict} lang={lang} />
          {result.states.length > 1 && <span className="small muted">{d.shifts.bothStates(result.states.join(" + "))}</span>}
        </p>
      )}
      {result && result !== "error" && (
        <p className="h3">{weekHeadline(result, d.shifts)}</p>
      )}
      {result && result !== "error" && <p className="small muted read">{d.disclaimer}</p>}
    </div>
  );

  const actions = (
    <div className="side">
      {adding ? (
        <ShiftForm lang={lang} onSave={(s) => { addShift(s); setAdding(false); }} onCancel={() => setAdding(false)} />
      ) : (
        <button className="btn btn-ink" onClick={() => setAdding(true)}><Plus />{d.shifts.add}</button>
      )}
      <Link className="btn btn-white" href={href(lang, "/shifts/check")}><Camera />{d.shifts.snap}</Link>
      <Link className="btn btn-white" href={href(lang, "/story")}>{d.shifts.story}</Link>
      {!isSample && <button className="btn btn-ghost" onClick={() => loadSampleAsking(d.home.sampleReplaces)}>{d.shifts.trySample}</button>}
      {shifts.length > 0 && (
        <button className="btn btn-ghost" onClick={() => (isSample ? clearAll() : saveShifts([]))}>
          {isSample ? d.shifts.clearSample : d.shifts.clear}
        </button>
      )}
    </div>
  );

  if (!profile) {
    return (
      <div className="stack-20">
        {head}
        <div className="tint stack-12">
          <p className="h3">{d.shifts.profileMissing}</p>
          <Link className="btn btn-ink" href={href(lang, "/start")}>{d.shifts.setProfile}</Link>
          <button className="btn btn-white" onClick={() => loadSampleAsking(d.home.sampleReplaces)}>{d.shifts.trySample}</button>
        </div>
      </div>
    );
  }

  if (result === "error") {
    return (
      <div className="stack-20">
        {head}
        <p className="banner" role="alert">{d.errors.generic}</p>
        <button className="btn btn-ink" onClick={() => saveShifts([])}>{d.shifts.clear}</button>
      </div>
    );
  }

  const hasFlag = !!result && [...result.findings, ...result.notes].some((f) => f.verdict === "may_break");
  return (
    <div className="two-col">
      <div className="stack-20">
        {head}
        {!result && (
          <div className="tint stack">
            <p className="h3">{d.shifts.empty}</p>
            <p>{d.shifts.emptyText}</p>
          </div>
        )}
        {result?.weeks.map((w) => (
          <Fragment key={w.week_start}>
            <FixWeek profile={profile} shifts={shifts} result={result} week_start={w.week_start} lang={lang} />
            <WeekStrip week={w} shifts={result.shifts} lang={lang} />
          </Fragment>
        ))}
        {result?.notes.map((n) => (
          <FindingBlock key={n.rule_id} f={n} lang={lang} chip />
        ))}
        {hasFlag && <PushedLink lang={lang} />}
        <div className="stack-12">
          {result?.shifts.map((sv) => (
            <ShiftCard key={sv.shift.id} sv={sv} lang={lang} open={sv.verdict === "may_break"} onDelete={sv.shift.id ? () => removeShift(sv.shift.id!) : undefined} />
          ))}
        </div>
        {hasFlag && (
          <div className="sticky-cta">
            <Link className="btn btn-ink" href={href(lang, "/act")}>{d.shifts.actCta}</Link>
          </div>
        )}
      </div>
      {actions}
    </div>
  );
}
