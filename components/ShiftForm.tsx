"use client";
import { useState } from "react";
import { Shift, TASKS, type ShiftInput, type Task } from "@/lib/schema";
import { shiftTimeProblem } from "@/lib/rules/sanity";
import { t, type Lang } from "@/lib/i18n";

type SchoolChoice = "auto" | "yes" | "no";

/** Type in one shift. Every field is checked before it is saved. */
/** Less common tasks, tucked under "Machines and building work" so the main list stays short. */
const MACHINE_TASKS: ReadonlySet<Task> = new Set<Task>([
  "fryer_manual", "dough_mixer", "meat_grinder", "power_saw", "woodworking_machine", "metal_machine", "crane_hoist",
  "roofing", "demolition", "excavation", "logging_sawmill", "mining", "brick_tile",
]);

export function ShiftForm({ lang, initial, onSave, onCancel, submitLabel }: {
  lang: Lang; initial?: Partial<ShiftInput>; onSave: (s: ShiftInput) => void; onCancel?: () => void; submitLabel?: string;
}) {
  const d = t(lang);
  const f = d.shifts.form;
  const taskChip = (k: Task) => (
    <button type="button" className="tag" key={k} aria-pressed={tasks.includes(k)}
      onClick={() => setTasks((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]))}>
      {d.tasks[k]}
    </button>
  );
  const [date, setDate] = useState(initial?.date ?? "");
  const [start, setStart] = useState(initial?.start ?? "");
  const [end, setEnd] = useState(initial?.end ?? "");
  const [endUnknown, setEndUnknown] = useState(initial?.end === null);
  const [brk, setBrk] = useState(initial?.break_min != null ? String(initial.break_min) : "");
  const [tasks, setTasks] = useState<Task[]>((initial?.tasks ?? []) as Task[]);
  const [school, setSchool] = useState<SchoolChoice>(initial?.school_day === true ? "yes" : initial?.school_day === false ? "no" : "auto");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = {
      ...(initial?.id ? { id: initial.id } : {}),
      date, start, end: endUnknown ? null : end,
      ...(brk.trim() ? { break_min: Number(brk) } : {}),
      tasks,
      ...(school === "auto" ? {} : { school_day: school === "yes" }),
    };
    const parsed = Shift.safeParse(candidate);
    if (!parsed.success) {
      setError(f.checkDate);
      return;
    }
    if (shiftTimeProblem(parsed.data)) {
      setError(f.badTimes);
      return;
    }
    setError(null);
    onSave(candidate as ShiftInput);
  };

  return (
    <form className="card stack-12" onSubmit={submit} noValidate>
      <div className="grid-2 stack-12">
        <div className="field">
          <label htmlFor="sf-date">{f.date}</label>
          <input id="sf-date" className="input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="sf-brk">{f.brk}</label>
          <input id="sf-brk" className="input" type="number" inputMode="numeric" min={0} max={600} value={brk} onChange={(e) => setBrk(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="sf-start">{f.start}</label>
          <input id="sf-start" className="input" type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="sf-end">{f.end}</label>
          <input id="sf-end" className="input" type="time" disabled={endUnknown} value={endUnknown ? "" : end ?? ""} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>
      <label className="small" style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 700 }}>
        <input type="checkbox" checked={endUnknown} onChange={(e) => setEndUnknown(e.target.checked)} style={{ width: 22, height: 22 }} />
        {f.endUnknown}
      </label>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label">{f.school}</legend>
        <div className="seg">
          {(["auto", "yes", "no"] as const).map((k) => (
            <button type="button" key={k} aria-pressed={school === k} onClick={() => setSchool(k)}>{f[k]}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label">{f.tasks}</legend>
        <div className="tags">
          {TASKS.filter((k) => !MACHINE_TASKS.has(k)).map(taskChip)}
        </div>
        <details open={tasks.some((k) => MACHINE_TASKS.has(k))}>
          <summary className="label">{f.moreTasks}</summary>
          <div className="tags" style={{ marginTop: 8 }}>
            {TASKS.filter((k) => MACHINE_TASKS.has(k)).map(taskChip)}
          </div>
        </details>
      </fieldset>
      {error && <p className="banner" role="alert" style={{ background: "var(--flag-tint)", color: "var(--flag)" }}>{error}</p>}
      <div className="btn-row row-lg">
        <button className="btn btn-ink" type="submit">{submitLabel ?? f.save}</button>
        {onCancel && <button className="btn btn-ghost" type="button" onClick={onCancel}>{f.cancel}</button>}
      </div>
    </form>
  );
}
