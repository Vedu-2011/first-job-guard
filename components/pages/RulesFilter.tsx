"use client";
import { useState } from "react";

/** "Show rules for" on /method. The full list is in the page already; picking a place only hides the other rows. */
export function RulesFilter({ label, all, places }: { label: string; all: string; places: { code: string; name: string; count: number }[] }) {
  const [code, setCode] = useState("");
  return (
    <div className="field" style={{ maxWidth: 360 }}>
      <label htmlFor="rules-where">{label}</label>
      <select id="rules-where" className="input" value={code} onChange={(e) => setCode(e.target.value)}>
        <option value="">{all}</option>
        {places.map((p) => <option key={p.code} value={p.code}>{`${p.name} (${p.count})`}</option>)}
      </select>
      {places.some((p) => p.code === code) && <style>{`.tbl-rules tr[data-where]:not([data-where="${code}"]) { display: none; }`}</style>}
    </div>
  );
}
