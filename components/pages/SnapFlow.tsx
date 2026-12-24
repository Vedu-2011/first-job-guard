"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Shift, type ShiftInput } from "@/lib/schema";
import type { ReadError, ReadShift, ScheduleRead } from "@/lib/schema/read";
import { isYearless, monthDayText, withYear } from "@/lib/schema/readDate";
import { addShift } from "@/lib/client/store";
import { readPhoto } from "@/lib/client/photo";
import { href, t, type Lang } from "@/lib/i18n";
import { readErrorText } from "@/lib/i18n/readError";
import { Camera, Upload } from "../Icons";
import { ShiftForm } from "../ShiftForm";
import { YearAsk } from "../YearAsk";

type Phase = { k: "pick" } | { k: "reading" } | { k: "review"; rows: ReadShift[]; readDates: (string | null)[]; demo: boolean } | { k: "error"; error: ReadError } | { k: "type" };

const asStr = (v: string | number | null) => (v === null ? "" : String(v));

/** Snap a schedule → AI reads it → the person checks every field → shifts are saved on the device. */
export function SnapFlow({ lang }: { lang: Lang }) {
  const d = t(lang);
  const c = d.camera;
  const router = useRouter();
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>({ k: "pick" });
  const [problem, setProblem] = useState<string | null>(null);
  const [year, setYear] = useState("");

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setPhase({ k: "reading" });
    const res = await readPhoto<ScheduleRead>("/api/read-schedule", file);
    if (!res.ok) return setPhase({ k: "error", error: res.error });
    if (!res.data.readable || res.data.shifts.length === 0) return setPhase({ k: "error", error: "unreadable" });
    setYear("");
    setProblem(null);
    setPhase({ k: "review", rows: res.data.shifts, readDates: res.data.shifts.map((r) => r.date), demo: res.demo });
  };

  const goShifts = () => router.push(href(lang, "/shifts"));

  if (phase.k === "type") {
    return (
      <div className="stack-20">
        <h1 className="h1">{d.shifts.add}</h1>
        <ShiftForm lang={lang} onSave={(s) => { addShift(s); goShifts(); }} onCancel={() => setPhase({ k: "pick" })} />
      </div>
    );
  }

  if (phase.k === "review") {
    const rows = phase.rows;
    // The dates as read, so fixing one row by hand doesn't change which year the others get.
    const dates = phase.readDates;
    const yearless = rows.some((r) => isYearless(r.date));
    const yearOk = /^20\d{2}$/.test(year);
    /** The full date to show and save: a date with no year stays empty until the person types the year. */
    const dateOf = (r: ReadShift) => (isYearless(r.date) ? withYear(r.date, year, dates) : r.date);
    const update = (i: number, key: keyof ReadShift, value: string) => {
      const next = rows.map((r, j) => {
        if (j !== i) return r;
        const v = key === "break_min" ? (value.trim() ? Number(value) : null) : value || null;
        return { ...r, [key]: v, unsure: r.unsure.filter((u) => u !== key) };
      });
      setPhase({ ...phase, rows: next });
    };
    const confirm = () => {
      if (yearless && !yearOk) return setProblem(c.yearFirst);
      const shifts: ShiftInput[] = rows.map((r) => ({
        date: dateOf(r) ?? "", start: r.start ?? "", end: r.end || null,
        ...(r.break_min !== null ? { break_min: r.break_min } : {}), tasks: r.tasks,
      }));
      const bad = shifts.findIndex((s) => !Shift.safeParse(s).success);
      if (bad >= 0) {
        setProblem(lang === "en" ? `Shift ${bad + 1}: check the date and times.` : `Turno ${bad + 1}: revisa la fecha y las horas.`);
        return;
      }
      shifts.forEach(addShift);
      goShifts();
    };
    return (
      <div className="stack-20">
        <div className="page-head">
          <h1 className="h1">{c.readTitle}</h1>
          <p>{c.readHint}</p>
          <p className="small muted" role="status">{c.notSaved}</p>
          {phase.demo && <p className="banner">{c.demo}</p>}
        </div>
        {yearless && <YearAsk lang={lang} dates={dates} year={year} onYear={(y) => { setYear(y); setProblem(null); }} />}
        {rows.map((r, i) => (
          <fieldset key={i} className="card stack-12" style={{ border: 0, margin: 0 }}>
            <legend className="h3" style={{ float: "left", width: "100%" }}>{lang === "en" ? `Shift ${i + 1}` : `Turno ${i + 1}`}</legend>
            <div className="grid-2 stack-12" style={{ clear: "both" }}>
              {(["date", "start", "end", "break_min"] as const).map((k) => {
                const id = `r${i}-${k}`;
                const value = k === "date" ? dateOf(r) : r[k];
                const partial = k === "date" && isYearless(r.date) ? monthDayText(r.date, lang) : null;
                const unsure = partial ? value === null : r.unsure.includes(k) || (k !== "break_min" && value === null);
                const hint = partial ? (yearOk ? c.badYear(partial) : c.noYear(partial)) : c.unsure;
                const label = k === "date" ? d.shifts.form.date : k === "start" ? d.shifts.form.start : k === "end" ? d.shifts.form.end : d.shifts.form.brk;
                return (
                  <div className="field" key={k}>
                    <label htmlFor={id}>{label}</label>
                    <input id={id} className={`input${unsure ? " unsure" : ""}`} type={k === "date" ? "date" : k === "break_min" ? "number" : "time"}
                      value={asStr(value)} aria-describedby={unsure ? `${id}-u` : undefined} onChange={(e) => update(i, k, e.target.value)} />
                    {unsure && <p id={`${id}-u`} className="small" style={{ color: "var(--unsure)", fontWeight: 700 }}>? {hint}</p>}
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
        {problem && <p className="banner" role="alert">{problem}</p>}
        <div className="btn-row row-lg">
          <button className="btn btn-ink" onClick={confirm}>{c.confirm}</button>
          <button className="btn btn-ghost" onClick={() => setPhase({ k: "pick" })}>{c.tryAgain}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-20">
      <div className="camera">
        <h1 className="h2">{d.shifts.snap}</h1>
        <p className="h3" style={{ color: "var(--vest)" }}>{c.promise}</p>
        <p className="small">{c.notSaved} {c.promiseSub}</p>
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
      <button className="btn btn-ghost" onClick={() => setPhase({ k: "type" })}>{c.type}</button>
    </div>
  );
}
