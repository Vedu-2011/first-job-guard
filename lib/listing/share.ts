import { z } from "zod";
import { AgeBand, Task, type Profile } from "@/lib/schema";
import type { ListingFacts, TimeRange } from "./read";

/**
 * The extension opens the site's draft page with the FACTS it found (age band, state, task tags, times), never the listing text.
 * Everything in the link is checked again here before use, so a hand-edited link can't break the page.
 */

export const SITE_URL = "https://first-job-guard.vercel.app";

export interface SharedCheck { profile: Profile; facts: ListingFacts; job: string; lang: "en" | "es" }

const DAYS = ["weekday", "weekend", "any"] as const;

export function encodeCheck(c: SharedCheck): string {
  const p = new URLSearchParams();
  p.set("a", c.profile.age_band);
  if (c.profile.state) p.set("s", c.profile.state);
  p.set("sc", c.profile.school_in_session ? "1" : "0");
  if (c.facts.tasks.length) p.set("t", c.facts.tasks.join(","));
  if (c.facts.ranges.length) p.set("r", c.facts.ranges.map((r) => `${r.start}-${r.end}-${r.days}`).join(","));
  if (c.facts.weekly_hours !== null) p.set("w", String(c.facts.weekly_hours));
  if (c.facts.min_age !== null) p.set("m", String(c.facts.min_age));
  if (c.facts.late_words.length) p.set("lw", c.facts.late_words.join("|"));
  if (c.job.trim()) p.set("j", c.job.trim().slice(0, 80));
  return p.toString();
}

const Min = z.coerce.number().int().min(0).max(1439);
const Range = z.tuple([Min, Min, z.enum(DAYS)]);

/** Reads a draft link. Returns null when the age is missing or wrong (nothing to check). Unknown tags and bad times are dropped. */
export function decodeCheck(query: string | URLSearchParams, lang: "en" | "es"): SharedCheck | null {
  const p = typeof query === "string" ? new URLSearchParams(query) : query;
  const age = AgeBand.safeParse(p.get("a"));
  if (!age.success) return null;
  const st = (p.get("s") ?? "").toUpperCase();
  const tasks = (p.get("t") ?? "").split(",").map((x) => Task.safeParse(x)).flatMap((r) => (r.success ? [r.data] : []));
  const ranges: TimeRange[] = (p.get("r") ?? "").split(",").filter(Boolean).flatMap((raw) => {
    const r = Range.safeParse(raw.split("-"));
    if (!r.success) return [];
    const [start, end, days] = r.data;
    return [{ start, end, days, text: clockText(start, end) }];
  }).slice(0, 8);
  const num = (k: string, max: number) => {
    const n = Number(p.get(k));
    return p.get(k) !== null && Number.isInteger(n) && n > 0 && n <= max ? n : null;
  };
  const late = (p.get("lw") ?? "").split("|").map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z -]{3,30}$/.test(w)).slice(0, 5);
  return {
    profile: { age_band: age.data, state: /^[A-Z]{2}$/.test(st) ? st : "", school_in_session: p.get("sc") !== "0" },
    facts: { tasks: [...new Set(tasks)], ranges, weekly_hours: num("w", 80), min_age: num("m", 21), late_words: late },
    job: (p.get("j") ?? "").replace(/[<>]/g, "").slice(0, 80),
    lang,
  };
}

function clockText(start: number, end: number): string {
  const f = (m: number) => {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}${mm ? `:${String(mm).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
  };
  return `${f(start)}-${f(end)}`;
}
