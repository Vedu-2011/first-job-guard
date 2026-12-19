"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfile } from "@/lib/client/store";
import { href, t, type Lang } from "@/lib/i18n";
import { stateName } from "@/lib/states";

interface StateRow { state: string; cases: number; minors: number; latest_fy: number }
interface CountyRow { county: string; cases: number; minors: number; latest_fy: number; top: string | null }
interface IndustryRow { industry: string; cases: number; minors: number }
const nf = (n: number, lang: Lang) => n.toLocaleString(lang === "en" ? "en-US" : "es-US");
const TOP_COUNTIES_SHOWN = 8;

/** U.S. DOL child labor cases by state and county (public enforcement data). */
export function NearMe({ lang, states, industries }: { lang: Lang; states: StateRow[]; industries: IndustryRow[] }) {
  const d = t(lang);
  const n = d.near;
  const profile = useProfile();
  const [picked, setPicked] = useState<string | null>(null);
  const st = picked ?? (profile?.state && states.some((s) => s.state === profile.state) ? profile.state : "CA");
  const [counties, setCounties] = useState<{ st: string; rows: CountyRow[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/data/counties/${st}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((rows: CountyRow[]) => { if (live) { setCounties({ st, rows }); setFailed(false); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [st]);

  const row = states.find((s) => s.state === st);
  const maxMinors = Math.max(...industries.map((i) => i.minors));
  const sorted = [...states].sort((a, b) => stateName(a.state).localeCompare(stateName(b.state)));
  return (
    <div className="stack-20">
      <div className="page-head">
        <h1 className="h1">{n.title}</h1>
        <div className="field" style={{ maxWidth: 360 }}>
          <label htmlFor="nm-state">{n.pick}</label>
          <select id="nm-state" className="input" value={st} onChange={(e) => setPicked(e.target.value)}>
            {sorted.map((s) => <option key={s.state} value={s.state}>{stateName(s.state)}</option>)}
          </select>
        </div>
      </div>
      {row && (
        <section className="stat" style={{ marginTop: 0 }} aria-live="polite">
          <p className="num tnum">{nf(row.minors, lang)}</p>
          <div>
            <p>{n.big("", stateName(st)).trim()}.</p>
            <p className="src">{n.cases(nf(row.cases, lang))} · {n.latest}: FY{row.latest_fy}</p>
          </div>
        </section>
      )}
      <div className="split">
        <section className="stack-12" aria-labelledby="nm-c">
          <h2 id="nm-c" className="h2">{n.counties}</h2>
          {failed && <p className="banner" role="alert">{d.errors.generic}</p>}
          {counties?.st === st && (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th scope="col">{n.county}</th><th scope="col">{d.near.minors}</th><th scope="col">{n.cases("").trim()}</th></tr></thead>
                <tbody>
                  {counties.rows.slice(0, TOP_COUNTIES_SHOWN).map((c) => (
                    <tr key={c.county}><td>{c.county}</td><td className="tnum">{nf(c.minors, lang)}</td><td className="tnum">{nf(c.cases, lang)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="stack-12" aria-labelledby="nm-i">
          <h2 id="nm-i" className="h2">{n.industries}</h2>
          <div className="bars">
            {industries.map((i) => (
              <div className="barrow" key={i.industry}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span className="small" style={{ fontWeight: 700 }}>{i.industry}</span>
                  <span className="small tnum">{nf(i.minors, lang)} {n.minors}</span>
                </span>
                <span className="track" aria-hidden="true"><span style={{ width: `${(i.minors / maxMinors) * 100}%` }} /></span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <p className="small muted read">{n.note}</p>
      <Link className="btn btn-ink" style={{ maxWidth: 360 }} href={href(lang, "/shifts")}>{n.check}</Link>
    </div>
  );
}
