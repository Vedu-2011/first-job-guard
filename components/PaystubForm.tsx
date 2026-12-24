"use client";
import { useState } from "react";
import { Paystub, type PaystubInput } from "@/lib/schema";
import type { PaystubRead } from "@/lib/schema/read";
import { isYearless, monthDayText, withYear } from "@/lib/schema/readDate";
import { YearAsk } from "./YearAsk";
import { t, type Lang } from "@/lib/i18n";

type FieldKey = "period_start" | "period_end" | "rate" | "hours" | "ot_hours" | "gross" | "net" | "employer" | "days";
const NUMERIC: FieldKey[] = ["rate", "hours", "ot_hours", "gross", "net", "days"];
const DATE: FieldKey[] = ["period_start", "period_end"];
const ORDER: FieldKey[] = ["period_start", "period_end", "rate", "hours", "ot_hours", "gross", "net", "employer", "days"];

export function fromRead(r: PaystubRead): { values: Record<FieldKey, string>; deductions: { label: string; amount: string }[]; unsure: string[] } {
  const s = (v: string | number | null) => (v === null ? "" : String(v));
  return {
    values: { period_start: s(r.period_start), period_end: s(r.period_end), rate: s(r.rate), hours: s(r.hours), ot_hours: s(r.ot_hours), gross: s(r.gross), net: s(r.net), employer: s(r.employer), days: "" },
    deductions: r.deductions.map((x) => ({ label: x.label, amount: String(x.amount) })),
    unsure: [...r.unsure, ...(["period_start", "period_end", "rate", "hours", "gross"] as const).filter((k) => r[k] === null)],
  };
}

function fromStub(p?: PaystubInput | null) {
  const s = (v: string | number | undefined) => (v === undefined ? "" : String(v));
  return {
    values: { period_start: s(p?.period_start), period_end: s(p?.period_end), rate: s(p?.rate), hours: s(p?.hours), ot_hours: s(p?.ot_hours), gross: s(p?.gross), net: s(p?.net), employer: s(p?.employer), days: s(p?.days_employed) } as Record<FieldKey, string>,
    deductions: (p?.deductions ?? []).map((x) => ({ label: x.label, amount: String(x.amount) })),
    unsure: [] as string[],
  };
}

/** Every paystub field, editable. Shaded fields = the reader wasn't sure. */
export function PaystubForm({ lang, initial, read, onSave, onCancel }: {
  lang: Lang; initial?: PaystubInput | null; read?: PaystubRead; onSave: (p: PaystubInput) => void; onCancel?: () => void;
}) {
  const d = t(lang);
  const f = d.paystub.fields;
  const start = read ? fromRead(read) : fromStub(initial);
  const [values, setValues] = useState(start.values);
  const [deductions, setDeductions] = useState(start.deductions);
  const [unsure, setUnsure] = useState<string[]>(start.unsure);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState("");
  // The dates as read, so fixing one by hand doesn't change which year the other gets.
  const dates = [start.values.period_start, start.values.period_end];
  const yearless = isYearless(values.period_start) || isYearless(values.period_end);
  const yearOk = /^20\d{2}$/.test(year);
  /** The full date to show and save: a date with no year stays empty until the person types the year. */
  const shown = (k: FieldKey) => (DATE.includes(k) && isYearless(values[k]) ? withYear(values[k], year, dates) ?? "" : values[k]);

  const label = (k: FieldKey) => (k === "days" ? f.days : f[k]);
  const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (yearless && !yearOk) return setError(d.camera.yearFirst);
    const candidate: PaystubInput = {
      period_start: shown("period_start"), period_end: shown("period_end"),
      rate: num(values.rate) ?? NaN, hours: num(values.hours) ?? NaN, gross: num(values.gross) ?? NaN,
      ...(num(values.ot_hours) !== undefined ? { ot_hours: num(values.ot_hours) } : {}),
      ...(num(values.net) !== undefined ? { net: num(values.net) } : {}),
      ...(values.employer.trim() ? { employer: values.employer.trim() } : {}),
      ...(num(values.days) !== undefined ? { days_employed: num(values.days) } : {}),
      // The tips answer belongs to this stub's own page, not to a field here: keep it while fixing a number. A newly read stub starts without one.
      ...(!read && initial?.tips ? { tips: initial.tips } : {}),
      deductions: deductions.filter((x) => x.label.trim() && x.amount.trim()).map((x) => ({ label: x.label.trim(), amount: Number(x.amount) })),
    };
    const parsed = Paystub.safeParse(candidate);
    if (!parsed.success) {
      const bad = parsed.error.issues[0]?.path[0];
      setError(lang === "en" ? `Check "${label(bad as FieldKey) ?? bad}".` : `Revisa "${label(bad as FieldKey) ?? bad}".`);
      return;
    }
    setError(null);
    onSave(candidate);
  };

  return (
    <form className="card stack-12" onSubmit={submit} noValidate>
      {yearless && <YearAsk lang={lang} dates={dates} year={year} onYear={(y) => { setYear(y); setError(null); }} />}
      <div className="grid-2 stack-12">
        {ORDER.map((k) => {
          const id = `pf-${k}`;
          const partial = DATE.includes(k) && isYearless(values[k]) ? monthDayText(values[k], lang) : null;
          const isUnsure = partial ? shown(k) === "" : unsure.includes(k);
          const hint = partial ? (yearOk ? d.camera.badYear(partial) : d.camera.noYear(partial)) : d.camera.unsure;
          return (
            <div className="field" key={k}>
              <label htmlFor={id}>{label(k)}</label>
              <input id={id} className={`input${isUnsure ? " unsure" : ""}`} value={shown(k)}
                type={DATE.includes(k) ? "date" : NUMERIC.includes(k) ? "number" : "text"} step={NUMERIC.includes(k) ? "0.01" : undefined}
                inputMode={NUMERIC.includes(k) ? "decimal" : undefined} aria-describedby={isUnsure ? `${id}-u` : undefined}
                onChange={(e) => { setValues({ ...values, [k]: e.target.value }); setUnsure(unsure.filter((u) => u !== k)); }} />
              {isUnsure && <p id={`${id}-u`} className="small" style={{ color: "var(--unsure)", fontWeight: 700 }}>? {hint}</p>}
            </div>
          );
        })}
      </div>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label">{f.deductions}</legend>
        {deductions.map((x, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 110px auto", gap: 8, alignItems: "end" }}>
            <div className="field"><label htmlFor={`d${i}l`} className="small">{f.dLabel}</label>
              <input id={`d${i}l`} className="input" value={x.label} onChange={(e) => setDeductions(deductions.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} /></div>
            <div className="field"><label htmlFor={`d${i}a`} className="small">{f.dAmount}</label>
              <input id={`d${i}a`} className="input" type="number" step="0.01" inputMode="decimal" value={x.amount} onChange={(e) => setDeductions(deductions.map((y, j) => (j === i ? { ...y, amount: e.target.value } : y)))} /></div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeductions(deductions.filter((_, j) => j !== i))}>{f.remove}</button>
          </div>
        ))}
        <button type="button" className="btn btn-white btn-sm" onClick={() => setDeductions([...deductions, { label: "", amount: "" }])}>{f.addD}</button>
      </fieldset>
      {error && <p className="banner" role="alert" style={{ background: "var(--flag-tint)", color: "var(--flag)" }}>{error}</p>}
      <div className="btn-row row-lg">
        <button className="btn btn-ink" type="submit">{d.paystub.check}</button>
        {onCancel && <button className="btn btn-ghost" type="button" onClick={onCancel}>{d.shifts.form.cancel}</button>}
      </div>
    </form>
  );
}
