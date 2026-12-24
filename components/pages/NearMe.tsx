"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfile } from "@/lib/client/store";
import { href, t, type Lang } from "@/lib/i18n";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { stateName } from "@/lib/states";
import { cleanZip, zipProblem } from "@/lib/zip";

interface StateRow { state: string; cases: number; minors: number; latest_fy: number }
interface CountyRow { fips: string; county: string; cases: number; minors: number; latest_fy: number; top_industries: string[] }
interface IndustryRow { industry: string; cases: number; minors: number }
interface ZipFile { zip: Record<string, string>; names?: Record<string, string> }
const nf = (n: number, lang: Lang) => n.toLocaleString(lang === "en" ? "en-US" : "es-US");
const fiscalYear = (y: number, lang: Lang) => (lang === "en" ? `FY${y}` : `año fiscal ${y}`);
const TOP_COUNTIES_SHOWN = 8;
const DOL_CHART = "https://www.dol.gov/agencies/whd/data/charts/child-labor";

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
}

/** U.S. DOL child labor cases by state and county (public enforcement data). A California ZIP jumps to its county. */
export function NearMe({ lang, states, industries, dataDate }: { lang: Lang; states: StateRow[]; industries: IndustryRow[]; dataDate: string }) {
  const d = t(lang);
  const n = d.near;
  const profile = useProfile();
  const [picked, setPicked] = useState<string | null>(null);
  const [zip, setZip] = useState("");
  const [zipTyped, setZipTyped] = useState("");
  const [zipMap, setZipMap] = useState<Record<string, string> | null>(null);
  const [quietNames, setQuietNames] = useState<Record<string, string>>({});
  const [counties, setCounties] = useState<{ st: string; rows: CountyRow[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [zipFailed, setZipFailed] = useState(false);

  const zipOk = /^\d{5}$/.test(zip);
  useEffect(() => {
    if (!zipOk || zipMap) return;
    let live = true;
    getJson<ZipFile>("/data/near-me/zip-county-CA.json").then((z) => { if (live) { setZipMap(z.zip); setQuietNames(z.names ?? {}); } }).catch(() => { if (live) setZipFailed(true); });
    return () => { live = false; };
  }, [zipOk, zipMap]);

  const fips = zipOk && zipMap ? zipMap[zip] ?? null : null;
  const zipMissing = zipOk && zipMap !== null && !fips;
  const st = fips ? "CA" : picked ?? (profile?.state && states.some((s) => s.state === profile.state) ? profile.state : "CA");

  useEffect(() => {
    let live = true;
    getJson<CountyRow[]>(`/data/near-me/by-state/${st}.json`)
      .then((rows) => { if (live) { setCounties({ st, rows }); setFailed(false); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [st]);

  const rows = counties?.st === st ? [...counties.rows].sort((a, b) => b.cases - a.cases) : null;
  const mine = fips && rows ? rows.find((c) => c.fips === fips) ?? null : null;
  const row = states.find((s) => s.state === st);
  const maxMinors = Math.max(...industries.map((i) => i.minors));
  const sorted = [...states].sort((a, b) => stateName(a.state).localeCompare(stateName(b.state)));
  const countyName = fips ? rows?.find((c) => c.fips === fips)?.county ?? quietNames[fips] : undefined;
  const trend = n.trendText(fmtInt(NUMBERS.N1_minors_fy2025, lang), fmtInt(NUMBERS.N1_minors_fy2013, lang));

  return (
    <div className="stack-20">
      <div className="page-head">
        <h1 className="h1">{n.title}</h1>
        <div className="split">
          <div className="field">
            <label htmlFor="nm-zip">{n.zip}</label>
            <input id="nm-zip" className="input" inputMode="numeric" autoComplete="postal-code" placeholder="94601" value={zip}
              onChange={(e) => { setZipTyped(e.target.value); setZip(cleanZip(e.target.value)); }} aria-describedby="nm-zip-help" />
            <p id="nm-zip-help" className="small muted">{n.zipHelp}</p>
          </div>
          <div className="field">
            <label htmlFor="nm-state">{n.pick}</label>
            <select id="nm-state" className="input" value={st} onChange={(e) => { setPicked(e.target.value); setZip(""); setZipTyped(""); }}>
              {sorted.map((s) => <option key={s.state} value={s.state}>{stateName(s.state)}</option>)}
            </select>
          </div>
        </div>
        <div aria-live="polite">
          {fips && countyName && <p className="small">{n.zipIs(zip, countyName)}</p>}
          {zipProblem(zipTyped) && <p className="banner" role="status">{zipProblem(zipTyped) === "digits" ? n.zipDigits : n.zipShort}</p>}
          {zipMissing && <p className="banner" role="status">{n.zipNotFound}</p>}
        </div>
      </div>

      {fips && rows && (
        <section className="stat" style={{ marginTop: 0 }} aria-labelledby="nm-mine">
          <p className="num tnum">{nf(mine?.minors ?? 0, lang)}</p>
          <div>
            <h2 id="nm-mine" className="h2">{n.yourCounty(countyName ?? "")}</h2>
            {mine ? (
              <>
                <p>{n.countyBig}.</p>
                <p className="src">{n.cases(nf(mine.cases, lang))} · {n.latest}: {fiscalYear(mine.latest_fy, lang)}</p>
                {mine.top_industries.length > 0 && <p className="small"><b>{n.topJobs}:</b> {mine.top_industries.join(" · ")}</p>}
              </>
            ) : <p>{n.noCounty}</p>}
          </div>
        </section>
      )}

      {row && (
        <section className="stat" style={{ marginTop: 0 }} aria-live="polite">
          <p className="num tnum">{nf(row.minors, lang)}</p>
          <div>
            <p><b>{n.stateTitle(stateName(st))}.</b> {n.big("", stateName(st)).trim()}.</p>
            <p className="src">{n.cases(nf(row.cases, lang))} · {n.latest}: {fiscalYear(row.latest_fy, lang)}</p>
          </div>
        </section>
      )}

      <div className="split">
        <section className="stack-12" aria-labelledby="nm-c">
          <h2 id="nm-c" className="h2">{n.counties}</h2>
          {(failed || zipFailed) && <p className="banner" role="alert">{d.errors.generic}</p>}
          {rows && (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th scope="col">{n.county}</th><th scope="col">{n.minors}</th><th scope="col">{n.cases("").trim()}</th><th scope="col">{n.latest}</th></tr></thead>
                <tbody>
                  {rows.slice(0, TOP_COUNTIES_SHOWN).map((c) => (
                    <tr key={c.fips} aria-current={c.fips === fips ? "true" : undefined} style={c.fips === fips ? { background: "var(--tint, #eef5ff)" } : undefined}>
                      <td>{c.county}</td><td className="tnum">{nf(c.minors, lang)}</td><td className="tnum">{nf(c.cases, lang)}</td><td className="tnum">{fiscalYear(c.latest_fy, lang)}</td>
                    </tr>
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

      <section className="tint stack" aria-labelledby="nm-trend">
        <h2 id="nm-trend" className="h2">{n.trendTitle}</h2>
        <p>{trend}.</p>
        <p className="small muted"><a className="src-chip" href={DOL_CHART} target="_blank" rel="noopener noreferrer">{n.trendSrc}</a></p>
      </section>
      <p className="small muted read">{n.note} {n.credit(dataDate)}</p>
      <Link className="btn btn-ink" style={{ maxWidth: 360 }} href={href(lang, "/shifts")}>{n.check}</Link>
    </div>
  );
}
