"use client";
import { useId, useState } from "react";
import type { ShiftVerdict } from "@/lib/rules";
import { fmtClock, fmtDate, fmtHours } from "@/lib/rules/format";
import { t, type Lang } from "@/lib/i18n";
import { VerdictChip } from "./VerdictChip";
import { FindingBlock } from "./FindingBlock";

/** Wallet-pass style shift. Tap to see each rule, why, and the law link. */
export function ShiftCard({ sv, lang, open: startOpen = false, onDelete }: { sv: ShiftVerdict; lang: Lang; open?: boolean; onDelete?: () => void }) {
  const d = t(lang);
  const [open, setOpen] = useState(startOpen);
  const panel = useId();
  const { shift, span } = sv;
  const end = span.endMin === null ? d.shifts.unknownEnd : fmtClock(span.endMin, lang);
  const hours = span.workedMin === null ? "?" : fmtHours(span.workedMin / 60);
  const shown = sv.findings.filter((f) => f.verdict !== "ok");
  const list = shown.length ? shown : sv.findings.slice(0, 1);
  return (
    <article className="shift" aria-label={`${fmtDate(shift.date, lang)} ${fmtClock(span.startMin, lang)}–${end}`}>
      <div className={`bar-${sv.verdict}`} />
      <div className="body">
        <button className="shift-toggle" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
          <span className="day">
            {fmtDate(shift.date, lang)} · {sv.school_day ? d.shifts.schoolDay : d.shifts.noSchool}
          </span>
          <span className="time" style={{ display: "block" }}>
            {fmtClock(span.startMin, lang)} – {end}
          </span>
          <span className="fields">
            <span style={{ display: "block" }} className="field-box"><small>{d.shifts.hours}</small><strong>{hours}</strong></span>
            <span style={{ display: "block" }} className="field-box"><small>{d.shifts.brk}</small><strong>{shift.break_min ? `${shift.break_min} min` : d.shifts.none}</strong></span>
            <span style={{ display: "block" }} className="field-box"><small>{d.shifts.job}</small><strong>{shift.tasks.length ? shift.tasks.map((k) => d.tasks[k]).join(", ") : d.shifts.none}</strong></span>
          </span>
          <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <VerdictChip v={sv.verdict} lang={lang} />
            <span className="small muted">{open ? d.shifts.tapLess : d.shifts.tapMore}</span>
          </span>
        </button>
        <div id={panel} hidden={!open}>
          {list.map((f, i) => (
            <FindingBlock key={`${f.rule_id}-${i}`} f={f} lang={lang} />
          ))}
          {onDelete && (
            <button className="btn btn-ghost btn-sm" onClick={onDelete} style={{ marginTop: 8 }}>{d.shifts.deleteShift}</button>
          )}
        </div>
      </div>
    </article>
  );
}
