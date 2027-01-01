"use client";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import type { Profile, ShiftInput } from "@/lib/schema";
import type { ShiftResult } from "@/lib/rules";
import { isCoveredState } from "@/lib/rules/data/rules";
import { hitToFinding } from "@/lib/rules/live/findings";
import { translateCite } from "@/lib/rules/live/cite";
import { fmtClock, fmtDate, fmtHours } from "@/lib/rules/format";
import { BeforeSend } from "../BeforeSend";
import { buildDraft } from "@/lib/drafts";
import { t, type Lang } from "@/lib/i18n";
import { sameTimes, type NewTimes, type Times } from "@/lib/fixweek/change";
import { cap, changeText, dayName, fixCopy, messageLine, rangeText, whyText, type Change } from "@/lib/fixweek/copy";
import { planWeek, recheck, type WeekPlan } from "@/lib/fixweek/plan";
import { keepWork } from "@/lib/fixweek/keep";
import { solveWeek, type Fix } from "@/lib/fixweek/solve";
import { Copy, Message } from "../Icons";
import { FindingBlock } from "../FindingBlock";
import css from "./FixWeek.module.css";

interface Props { profile: Profile; shifts: ShiftInput[]; result: ShiftResult; week_start: string; lang: Lang }
interface Answer { plan: WeekPlan; fix: Fix; after: ReturnType<typeof recheck>; ok: boolean; /** The smallest change was to skip everything, so these hours keep some work instead. */ kept: boolean }

/** A flagged week, one button, and the closest week that breaks no rule the app checks. All of it runs on this device. */
export function FixWeek({ profile, shifts, result, week_start, lang }: Props) {
  const c = fixCopy[lang];
  const plan = useMemo(() => planWeek(profile, shifts, week_start), [profile, shifts, week_start]);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);
  const [showOld, setShowOld] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  if (!plan) return null;
  if (plan.kind === "overlap") return <p className="banner">{c.overlap}</p>;

  const now = answer?.plan === plan ? answer : null; // an answer for an older list of shifts is never shown
  const run = () => {
    if (now) { setShowOld(!showOld); return; }
    if (busy) return;
    setBusy(true);
    // On a phone the bars sit under the bottom bar, so bring them up before they slide.
    if (bars.current && bars.current.getBoundingClientRect().bottom > window.innerHeight - 150) {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      panel.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    }
    // Let the button say "working" before the search takes the thread.
    setTimeout(() => {
      const found = solveWeek(plan.input);
      const kept = found.times.every((x) => x === null) ? keepWork(plan.input) : null;
      const fix = kept ? { ...found, times: kept } : found;
      const after = recheck(profile, shifts, plan, fix.times);
      const ok = after.breaks === 0 && fix.times.some((x) => x !== null);
      setAnswer({ plan, fix, after, ok, kept: kept !== null });
      if (!ok) title.current?.focus(); // the button goes away, so the keyboard needs a place to stand
      setShowOld(false);
      setBusy(false);
    }, 30);
  };
  const shown: NewTimes[] = now?.ok && !showOld ? now.fix.times : plan.old;
  const id = `fix-${week_start}`;
  const open = plan.skipped.length > 0;
  const headline = !now || (now.ok && showOld) ? c.before : !now.ok ? (now.fix.times.some((x) => x) ? c.unsure : c.none)
    : open ? c.openDone : now.after.left.length ? c.hoursDone : c.done;
  const under = !now ? [c.beforeSub] : !now.ok || showOld ? []
    : [now.kept ? c.kept : now.fix.status !== "smallest" ? c.one : open ? "" : c.smallest, open ? c.open : "", now.after.doubts.length ? c.doubtBelow : ""];
  return (
    <section ref={panel} className={`card ${css.panel}`} aria-labelledby={`${id}-week ${id}`}>
      <div className={css.head}>
        <div>
          <p className="label muted" id={`${id}-week`}>{c.week(fmtDate(week_start, lang))}</p>
          <h2 ref={title} tabIndex={-1} className="h2" id={id} aria-live="polite">{headline}</h2>
          <p className="small">{under.filter(Boolean).join(" ")}</p>
        </div>
        {(!now || now.ok) && (
          <button type="button" className={`btn ${now ? "btn-vest" : "btn-ink"} ${css.go}`} onClick={run} aria-busy={busy} aria-describedby={`${id}-week`}>
            {busy ? c.working : now ? (showOld ? c.back : c.again) : c.button}
          </button>
        )}
      </div>
      <div ref={bars}><Bars plan={plan} shown={shown} flagged={!now?.ok || showOld} result={result} lang={lang} /></div>
      {now?.ok && <After key={week_start} answer={now} profile={profile} lang={lang} />}
    </section>
  );
}

const HOUR = 60;
/** The part of the day to draw: whole 3-hour steps around every old and new time. */
function frameOf(times: NewTimes[]): { from: number; to: number } {
  const real = times.filter((x): x is Times => x !== null);
  const from = Math.floor(Math.min(...real.map((x) => x.start)) / (3 * HOUR)) * 3 * HOUR;
  const to = Math.ceil(Math.max(...real.map((x) => x.end)) / (3 * HOUR)) * 3 * HOUR;
  return { from, to };
}

/** One row per shift: the bar slides from the old hours to the new ones, and the old hours stay behind as a pale track. */
function Bars({ plan, shown, flagged, result, lang }: { plan: WeekPlan; shown: NewTimes[]; flagged: boolean; result: ShiftResult; lang: Lang }) {
  const c = fixCopy[lang];
  const { from, to } = frameOf([...plan.old, ...shown]);
  const pct = (m: number) => ((m - from) / (to - from)) * 100;
  const cut = (x: Times) => `inset(0 ${100 - pct(x.end)}% 0 ${pct(x.start)}% round 6px)`;
  const step = to - from > 12 * HOUR ? 6 * HOUR : 3 * HOUR;
  const ticks = Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
  const bad = (s: ShiftInput) => flagged && result.shifts.some((v) => v.shift.date === s.date && v.shift.start === s.start && v.verdict === "may_break");
  return (
    <div>
      <ul className={css.rows}>
        {plan.shifts.map((s, i) => {
          const old = plan.old[i];
          const x = shown[i];
          const changed = !sameTimes(old, x);
          return (
            <li key={`${s.date}-${s.start}-${i}`} className={css.row}>
              <span className={css.day}>{cap(dayName(s.date, lang))}</span>
              <span className={css.time}>
                <strong className="tnum">{x ? rangeText(x, lang) : c.off}</strong>
                {changed && <span className={css.was}>{c.was(rangeText(old, lang))}</span>}
              </span>
              <span className={css.track} aria-hidden="true">
                <span className={css.ghost} style={{ clipPath: cut(old) }} />
                <span className={`${css.bar} ${bad(s) ? css.bad : ""} ${changed ? css.moved : ""}`}
                  style={{ clipPath: x ? cut(x) : cut({ start: old.start, end: old.start }), "--i": i } as CSSProperties} />
              </span>
            </li>
          );
        })}
      </ul>
      <p className={css.ticks} aria-hidden="true">
        {ticks.map((m) => <span key={m} style={{ left: `${pct(m)}%`, transform: `translateX(${m === from ? 0 : m === to ? -100 : -50}%)` }}>{fmtClock(m, lang).replace(":00", "")}</span>)}
      </p>
    </div>
  );
}

/** What changed, why, what is still open, and the message for the manager. */
function After({ answer, profile, lang }: { answer: Answer; profile: Profile; lang: Lang }) {
  const c = fixCopy[lang];
  const { plan, fix, after: { doubts, left } } = answer;
  const changes = plan.shifts.flatMap((s, i): (Change & { i: number })[] => (sameTimes(plan.old[i], fix.times[i]) ? []
    : [{ i, date: s.date, old: plan.old[i], now: fix.times[i], twice: plan.shifts.filter((o) => o.date === s.date).length > 1 }]));
  const hoursOf = (times: NewTimes[]) => fmtHours(times.reduce((a, x, i) => a + (x ? x.end - x.start - (plan.shifts[i].break_min ?? 0) : 0), 0) / HOUR);
  const states = plan.input.states;
  return (
    <div className="stack-20">
      <ul className={css.changes}>
        {changes.map((x) => {
          const hit = fix.blocked.find((b) => b.shift === x.i)?.hit;
          const law = hit && hitToFinding(hit, plan.shifts, plan.week_start);
          return (
            <li key={x.i}>
              <p className="h3">{changeText(x, lang)}</p>
              {hit && law && (
                <p className="small">{whyText(hit, lang)}{" "}
                  <a className="link" href={law.source_url} target="_blank" rel="noopener noreferrer">{t(lang).readLaw} · {translateCite(law.cite, lang)}</a>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="h3 tnum">{c.hours(hoursOf(fix.times), hoursOf(plan.old))}</p>
      {plan.skipped.length > 0 && <p>{c.skipped(plan.skipped.map((s) => s.date))}</p>}
      {states[0] === "" ? <p className="small">{c.federal}</p> : states.some((s) => !isCoveredState(s)) && <p className="small">{c.missing}</p>}
      {(["task", "meal"] as const).map((k) => {
        const mine = left.filter((f) => f.evidence.kind === k);
        return mine.length > 0 && <div key={k} className="stack"><p>{c[k]}</p>{mine.map((f, i) => <FindingBlock key={i} f={f} lang={lang} />)}</div>;
      })}
      {doubts.length > 0 && <div className="stack"><p>{c.doubt}</p>{doubts.map((f, i) => <FindingBlock key={i} f={f} lang={lang} chip />)}</div>}
      <ManagerMessage profile={profile} plan={plan} changes={changes} lang={lang} />
    </div>
  );
}

function ManagerMessage({ profile, plan, changes, lang }: { profile: Profile; plan: WeekPlan; changes: Change[]; lang: Lang }) {
  const c = fixCopy[lang];
  const [to, setTo] = useState<Lang>(lang);
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const text = edited ?? buildDraft("times", "friendly", to, {
    profile, findings: [], owed: 0, week: { week_start: plan.week_start, lines: changes.map((x) => messageLine(x, to)), noEnd: plan.skipped.map((s) => s.date) },
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  };
  const id = `fix-message-${plan.week_start}`;
  return (
    <div className="stack-12">
      <BeforeSend lang={lang} />
      <div className={css.msgHead}>
        <label className="h3" htmlFor={id}>{c.message}</label>
        <div className="seg" role="group" aria-label={c.lang}>
          {(["en", "es"] as const).map((x) => (
            <button key={x} type="button" lang={x} aria-pressed={to === x} onClick={() => { setTo(x); setEdited(null); setCopied(false); }}>{x === "en" ? "English" : "Español"}</button>
          ))}
        </div>
      </div>
      <textarea id={id} className={`draft ${css.draft}`} lang={to} rows={13} value={text} onChange={(e) => { setEdited(e.target.value); setCopied(false); }} />
      <div className={css.send}>
        <button type="button" className="btn btn-ink" onClick={copy}><Copy />{copied ? c.copied : c.copy}</button>
        <a className={`btn ${css.sms}`} href={`sms:?&body=${encodeURIComponent(text)}`}><Message />{c.sms}</a>
      </div>
      <span className="sr-only" role="status">{copied ? c.copied : ""}</span>
      <p className="small">{c.send}</p>
    </div>
  );
}
