"use client";
import Link from "next/link";
import { useState } from "react";
import type { ReadError, ReadResponse } from "@/lib/schema/read";
import type { Profile } from "@/lib/schema";
import { nothingToCheck, onlyAgeToCheck, storyTasks } from "@/lib/hybrid/storyFacts";
import { SAMPLE_STORY_PROFILE, sampleStory } from "@/lib/sample/story";
import { readErrorText } from "@/lib/i18n/readError";
import { STORY_MAX_CHARS, type StoryRead, type StoryShift } from "@/lib/hybrid/schema";
import { verifyStory, type HybridResult } from "@/lib/hybrid/verify";
import { useHydrated, useProfile } from "@/lib/client/store";
import { clockEs, fmtClock } from "@/lib/rules/format";
import { href, t, type Lang } from "@/lib/i18n";
import { FindingBlock } from "../FindingBlock";
import { PushedLink } from "../PushedLink";

type Phase =
  | { k: "write" }
  | { k: "reading" }
  | { k: "confirm"; read: StoryRead; demo: boolean }
  | { k: "result"; read: StoryRead; result: HybridResult }
  | { k: "sample"; text: string; read: StoryRead; result: HybridResult }
  | { k: "error"; error: ReadError };

const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));

async function sendStory(text: string, p: Profile): Promise<ReadResponse<StoryRead>> {
  if (!navigator.onLine) return { ok: false, error: "offline" };
  try {
    const res = await fetch("/api/read-story", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, age_band: p.age_band, state: p.state, also_states: p.also_states, school_in_session: p.school_in_session }),
    });
    return (await res.json()) as ReadResponse<StoryRead>;
  } catch {
    return { ok: false, error: navigator.onLine ? "server" : "offline" };
  }
}

/** Free-text story → AI pulls out facts + proposes rules → the person confirms → code checks each proposal. */
export function StoryView({ lang }: { lang: Lang }) {
  const d = t(lang);
  const s = d.story;
  const hydrated = useHydrated();
  const profile = useProfile();
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>({ k: "write" });

  if (!hydrated) return <div className="skeleton" aria-hidden="true" style={{ height: 200 }} />;

  const head = (
    <div className="page-head">
      <h1 className="h1">{s.title}</h1>
      <p className="read">{s.lead}</p>
    </div>
  );

  // One tap to a full result: Maya's made-up story, facts written ahead of time, checked live. Nothing is sent or saved.
  const showSample = () => {
    const { text: story, read } = sampleStory(lang);
    setPhase({ k: "sample", text: story, read, result: verifyStory(SAMPLE_STORY_PROFILE, read, story) });
  };
  const sampleButton = (
    <div className="stack">
      <button className="btn btn-white" onClick={showSample}>{s.sampleTry}</button>
      <p className="small muted">{s.sampleHint}</p>
    </div>
  );

  if (!profile && phase.k !== "sample") {
    return (
      <div className="stack-20">
        {head}
        <div className="tint stack-12">
          <p className="h3">{s.needProfile}</p>
          <Link className="btn btn-ink" href={href(lang, "/start")}>{d.shifts.setProfile}</Link>
        </div>
        {sampleButton}
      </div>
    );
  }

  const submit = async () => {
    if (!profile) return;
    setPhase({ k: "reading" });
    const res = await sendStory(text, profile);
    if (!res.ok) return setPhase({ k: "error", error: res.error });
    setPhase({ k: "confirm", read: res.data, demo: res.demo });
  };

  // Spanish needs the article after the qualifier: "empieza a las 4:00 p. m.", "termina después de la 1:00 a. m."
  const clock = (v: string, q: string) => {
    const word = q === "before" ? s.before : q === "after" ? s.after : q === "about" ? s.about : lang === "es" ? "a" : "";
    return `${word ? `${word} ` : ""}${lang === "es" ? clockEs(toMin(v)) : fmtClock(toMin(v), lang)}`;
  };
  const shiftLine = (x: StoryShift) => {
    const parts: string[] = [x.weekday ? s.days[x.weekday] : s.aDay];
    if (x.date) parts.push(x.date);
    if (x.start) parts.push(`${s.starts} ${clock(x.start, x.start_q)}`);
    if (x.end) parts.push(`${s.ends} ${clock(x.end, x.end_q)}`);
    if (x.hours !== null) parts.push(s.hours(String(x.hours), x.hours_q === "more_than"));
    if (x.school_day !== null) parts.push(x.school_day ? s.schoolDay : s.noSchoolDay);
    return parts.join(" · ");
  };

  const restart = () => setPhase({ k: "write" });
  const typeLink = <Link className="btn btn-white" href={href(lang, "/shifts")}>{s.typeInstead}</Link>;

  if (phase.k === "confirm" || phase.k === "result" || phase.k === "sample") {
    const read = phase.read;
    const isSample = phase.k === "sample";
    const checkedProfile = isSample ? SAMPLE_STORY_PROFILE : profile;
    if (!checkedProfile) return null;
    const empty = nothingToCheck(read);
    const ageOnly = onlyAgeToCheck(read, checkedProfile.age_band);
    const work = storyTasks(read);
    const facts = (
      <div className="tint stack-12">
        <h2 className="h3">{s.understood}</h2>
        {empty && <p>{ageOnly ? s.onlyAge : s.nothingRead}</p>}
        {empty && work.other.length > 0 && <p>{s.otherLabel}: {work.other.join(", ")}</p>}
        {!empty && (
          <ul className="stack" style={{ margin: 0, paddingLeft: 20 }}>
            {read.age !== null && <li>{s.ageSaid(read.age)}</li>}
            {read.school_in_session !== null && <li>{read.school_in_session ? s.schoolYear : s.summerTime}</li>}
            {read.shifts.map((x, i) => <li key={i}>{shiftLine(x)}</li>)}
            {read.week_is_school_week !== null && <li>{read.week_is_school_week ? s.schoolWeekYes : s.schoolWeekNo}</li>}
            {read.week_hours !== null && <li>{s.weekHours(String(read.week_hours), read.week_hours_q === "more_than")}</li>}
            {work.tasks.length > 0 && <li>{s.tasksLabel}: {work.tasks.map((k) => d.tasks[k]).join(", ")}</li>}
            {work.other.length > 0 && <li>{s.otherLabel}: {work.other.join(", ")}</li>}
          </ul>
        )}
        {phase.k === "confirm" && phase.demo && <p className="small muted">{d.camera.demo}</p>}
        {phase.k === "confirm" && <p className="small muted">{s.understoodHint}</p>}
      </div>
    );

    if (phase.k === "confirm") {
      return (
        <div className="stack-20">
          {head}
          {facts}
          <div className="btn-row row-lg">
            {(!empty || ageOnly) && <button className="btn btn-ink" onClick={() => setPhase({ k: "result", read, result: verifyStory(checkedProfile, read, text) })}>{s.confirm}</button>}
            {typeLink}
            <button className="btn btn-ghost" onClick={restart}>{s.again}</button>
          </div>
        </div>
      );
    }

    const r = phase.result;
    const found = [...r.verified, ...r.codeFound];
    return (
      <div className="stack-20">
        {phase.k === "sample" ? (
          <>
            <div className="page-head">
              <p><span className="sample">{d.sampleTag}</span></p>
              <h1 className="h1">{s.title}</h1>
            </div>
            <div className="tint stack">
              <h2 className="h3">{s.sampleSaid}</h2>
              <p className="read">“{phase.text}”</p>
              <p className="small muted read">{s.sampleNote}</p>
            </div>
          </>
        ) : head}
        {facts}
        <section className="stack-12" aria-labelledby="story-results">
          <h2 className="h2" id="story-results">{s.resultsTitle}</h2>
          {r.ageMismatch !== null && <p className="tint read" role="note">{s.ageMismatch(r.ageMismatch, d.start.ages[checkedProfile.age_band])}</p>}
          {r.allowedYoung && (
            <div className="tint stack">
              <h3 className="h3">{s.allowedYoungTitle}</h3>
              <p className="read">{s.allowedYoung(lang === "en" ? r.allowedYoung.job : r.allowedYoung.job_es)}</p>
              <a className="small" href={r.allowedYoung.source_url} target="_blank" rel="noopener noreferrer">{s.askLaw}</a>
            </div>
          )}
          {found.length === 0 && r.ask.length === 0 && !r.allowedYoung && <p className="read">{s.noneFound}</p>}
          {r.verified.map((f, i) => <FindingBlock key={`v-${f.rule_id}-${i}`} f={f} lang={lang} chip />)}
          {r.verified.length > 0 && r.codeFound.length > 0 && <h3 className="h3">{s.alsoFound}</h3>}
          {r.codeFound.map((f, i) => <FindingBlock key={`c-${f.rule_id}-${i}`} f={f} lang={lang} chip />)}
          {r.askHours && (
            <div className="tint stack">
              <h3 className="h3">{s.askHoursTitle}</h3>
              <p className="read">{s.askHours}</p>
            </div>
          )}
          {found.some((f) => f.verdict === "may_break") && <p><PushedLink lang={lang} className="text-link" /></p>}
        </section>
        {r.ask.length > 0 && (
          <section className="stack-12" aria-labelledby="story-ask">
            <h2 className="h2" id="story-ask">{s.askTitle(r.ask.length)}</h2>
            <p className="read">{isSample ? s.askLeadSample : r.ask.every((a) => a.because_age) ? s.askLeadAge : s.askLead}</p>
            {r.ask.map((a) => (
              <div key={a.rule_id} className="finding fill-cant_tell stack">
                <p className="what">{lang === "en" ? a.rule_words : a.rule_words_es}</p>
                <p className="small">{s.askSettle} {a.because_age ? s.askAge : lang === "en" ? a.question : a.question_es}</p>
                {a.relied_on && <p className="small muted">{s.because} “{a.relied_on}”</p>}
                <a className="small" href={a.source_url} target="_blank" rel="noopener noreferrer">{s.askLaw}</a>
              </div>
            ))}
          </section>
        )}
        {r.cleared.length > 0 && (
          <section className="stack-12" aria-labelledby="story-cleared">
            <h2 className="h2" id="story-cleared">{s.clearedTitle}</h2>
            <p className="read">{s.clearedLead}</p>
            <ul className="stack read">
              {r.cleared.map((c) => (
                <li key={c.rule_id}>
                  {lang === "en" ? c.rule_words : c.rule_words_es}{" "}
                  <a className="small" href={c.source_url} target="_blank" rel="noopener noreferrer">{s.askLaw}</a>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="small muted read">{s.howItWorks}</p>
        <p className="small muted read">{d.disclaimer}</p>
        <div className="btn-row row-lg">
          <Link className={isSample ? "btn btn-white" : "btn btn-ink"} href={href(lang, "/shifts")}>{s.addShifts}</Link>
          <button className={isSample ? "btn btn-ink" : "btn btn-ghost"} onClick={restart}>{isSample ? s.writeOwn : s.again}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-20">
      {head}
      <div className="field">
        <label htmlFor="story">{s.label}</label>
        <textarea
          id="story" className="input" rows={5} maxLength={STORY_MAX_CHARS} value={text}
          placeholder={s.placeholder} onChange={(e) => setText(e.target.value)} disabled={phase.k === "reading"}
        />
        <p className="small muted">{s.notSaved}</p>
      </div>
      {phase.k === "error" && (
        <div className="tint stack" role="alert">
          <p>{readErrorText(phase.error, s)}</p>
        </div>
      )}
      <div className="btn-row row-lg">
        <button className="btn btn-ink" onClick={submit} disabled={phase.k === "reading" || text.trim().length < 5}>
          {phase.k === "reading" ? s.reading : s.read}
        </button>
        {typeLink}
      </div>
      {phase.k !== "reading" && sampleButton}
      <p className="small muted read">{s.howItWorks}</p>
    </div>
  );
}
