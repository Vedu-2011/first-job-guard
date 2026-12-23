"use client";
import Link from "next/link";
import { useState } from "react";
import { AgeBand, type Profile } from "@/lib/schema";
import { saveProfile, useProfile } from "@/lib/client/store";
import { href, t, type Lang } from "@/lib/i18n";
import { PICKABLE_STATES, stateName } from "@/lib/states";

type Step = 1 | 2 | 3 | "done";

/** 20-second profile. Saved only on this device. */
export function StartFlow({ lang }: { lang: Lang }) {
  const d = t(lang);
  const saved = useProfile();
  const [step, setStep] = useState<Step>(1);
  const [draft, setDraft] = useState<Partial<Profile>>({});
  const p: Partial<Profile> = { ...(saved ?? {}), ...draft };
  const set = (x: Partial<Profile>) => setDraft((cur) => ({ ...cur, ...x }));

  if (step === "done" && p.age_band) {
    return (
      <div className="stack-20">
        <h1 className="h1">{d.start.gotIt}</h1>
        <p className="h3">{d.start.summary(d.start.ages[p.age_band], p.state ? stateName(p.state) : "", p.school_in_session ?? true)}</p>
        <div className="tint stack">
          <h2 className="h3">{d.start.changes}</h2>
          <p>{d.start.changeLines[p.age_band]}</p>
        </div>
        <div className="btn-row row-lg">
          <Link className="btn btn-ink" href={href(lang, "/shifts")}>{d.home.ctaShifts}</Link>
          <Link className="btn btn-white" href={href(lang, "/paystub")}>{d.home.ctaPaystub}</Link>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setStep(1)}>{d.start.change}</button>
      </div>
    );
  }

  const finish = (school: boolean) => {
    const also = p.state && p.also_states?.[0] && p.also_states[0] !== p.state ? [p.also_states[0]] : undefined;
    const profile: Profile = { age_band: p.age_band ?? "14-15", state: p.state ?? "", also_states: also, city: p.city || undefined, school_in_session: school };
    saveProfile(profile);
    setDraft({});
    setStep("done");
  };

  return (
    <div className="stack-20">
      <p className="kicker" aria-live="polite">{d.start.stepOf(step === "done" ? 3 : step)}</p>
      {step === 1 && (
        <fieldset className="stack-12" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ marginBottom: 8 }}><h1 className="h1">{d.start.ageQ}</h1></legend>
          <p className="muted">{d.start.ageHint}</p>
          {AgeBand.options.map((a) => (
            <button key={a} className="choice" aria-pressed={p.age_band === a} onClick={() => { set({ age_band: a }); setStep(2); }}>
              {d.start.ages[a]}
            </button>
          ))}
        </fieldset>
      )}
      {step === 2 && (
        <div className="stack-12">
          <h1 className="h1">{d.start.whereQ}</h1>
          <div className="field">
            <label htmlFor="state">{d.start.stateLabel}</label>
            <select id="state" className="input" value={p.state ?? ""} onChange={(e) => set({ state: e.target.value })}>
              <option value="">{d.start.stateSkip}</option>
              {PICKABLE_STATES.map((s) => (
                <option key={s} value={s}>{stateName(s)}</option>
              ))}
            </select>
          </div>
          {p.state && (
            <div className="field">
              <label htmlFor="state2">{d.start.state2Label}</label>
              <select id="state2" className="input" value={p.also_states?.[0] ?? ""} onChange={(e) => set({ also_states: e.target.value ? [e.target.value] : undefined })}>
                <option value="">{d.start.state2None}</option>
                {PICKABLE_STATES.filter((s) => s !== p.state).map((s) => (
                  <option key={s} value={s}>{stateName(s)}</option>
                ))}
              </select>
              <p className="small muted">{d.start.state2Hint}</p>
            </div>
          )}
          <div className="field">
            <label htmlFor="city">{d.start.cityLabel}</label>
            <input id="city" className="input" value={p.city ?? ""} maxLength={60} autoComplete="address-level2" onChange={(e) => set({ city: e.target.value })} />
            <p className="small muted">{d.start.cityHint}</p>
          </div>
          <div className="btn-row row-lg">
            <button className="btn btn-ink" onClick={() => setStep(3)}>{d.start.next}</button>
            <button className="btn btn-ghost" onClick={() => setStep(1)}>{d.start.back}</button>
          </div>
        </div>
      )}
      {step === 3 && (
        <fieldset className="stack-12" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ marginBottom: 8 }}><h1 className="h1">{d.start.schoolQ}</h1></legend>
          <button className="choice" aria-pressed={p.school_in_session === true} onClick={() => finish(true)}>{d.start.schoolYes}</button>
          <button className="choice" aria-pressed={p.school_in_session === false} onClick={() => finish(false)}>{d.start.schoolNo}</button>
          <button className="btn btn-ghost" onClick={() => setStep(2)}>{d.start.back}</button>
        </fieldset>
      )}
    </div>
  );
}
