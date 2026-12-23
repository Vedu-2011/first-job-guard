/**
 * G9.4 step 1: draw 50 real job listings with a fixed seed and save the text the extension would read.
 * In:  <data>/boards.json = the job boards read (order matters for the draw); <data>/api/*.json = public job feeds (Greenhouse Job Board API, Lever Postings API, NYC Open Data kpav-sd4t).
 * Out: <data>/texts/Lnn.txt (phones, emails and links masked; stays OUT of git) and test-data/listing-test/sample.json (no employer names).
 * The draw looks only at source, job title and place, never at the duties or the checker's answer.
 * Usage: node scripts/listing-test/collect.mjs <data dir>
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { chromium } from "@playwright/test";
import { rolldown } from "rolldown";

const DATA = process.argv[2];
const SEED = 20261223;
const QUOTA = { food: 20, store: 12, public: 10, city: 8 };
const MAX_PER_EMPLOYER = { food: 5, store: 2, public: 3, city: 8 };

function rng(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rand = rng(SEED);
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Which employers' boards were read. The list stays outside git with the texts: no employer names in this repo.
const { greenhouse: GH, lever: LV } = JSON.parse(readFileSync(path.join(DATA, "boards.json"), "utf8"));
const MANAGER = /manager|director|supervisor|chef\b|\blead\b|leader|trainer|engineer|coordinator|specialist|nurse|3ic|stylist lead/i;
const FOOD = /\bcooks?\b|dishwash|busser|\bhosts?\b|hostess|server|food runner|runner|barista|cashier|baker|culinary aide|dietary|crew|attendant.*cafe|cafe attendant|breakfast attendant|prep/i;
const PUBLIC = /lifeguard|party host|conversion crew|housekeep|attendant|usher|youth worker|laundry|golf shop|swim|caddie|greenskeeper|grounds/i;
const STORE = /sales associate|stylist|ambassador|stock|key ?holder|operations associate|seasonal associate|retail/i;
const CITY = /\baide\b|\bintern\b|seasonal|attendant|helper|\bcook\b|cashier|\bclerk\b|laborer|playground|custodia|recreation|park worker|summer/i;
const CITY_SKIP = /attorney|law|graduate|supervis|manager|director|associate correctional|police/i;

const ST = { Alabama: "AL", Arizona: "AZ", California: "CA", Colorado: "CO", Connecticut: "CT", Florida: "FL", Georgia: "GA", Illinois: "IL", Indiana: "IN", Kentucky: "KY", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Missouri: "MO", Nevada: "NV", "New Jersey": "NJ", "New York": "NY", "North Carolina": "NC", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", Tennessee: "TN", Texas: "TX", Utah: "UT", Virginia: "VA", Washington: "WA", Wisconsin: "WI", "District of Columbia": "DC" };
const CODES = new Set([...Object.values(ST), "AR", "DE", "HI", "ID", "IA", "KS", "LA", "ME", "MS", "MT", "NE", "NH", "NM", "ND", "SC", "SD", "VT", "WV", "WY", "AK"]);
function stateOf(place) {
  const code = [...place.matchAll(/\b([A-Z]{2})\b/g)].map((m) => m[1]).find((c) => CODES.has(c));
  if (code) return code;
  const name = Object.keys(ST).find((n) => new RegExp(`\\b${n}\\b`, "i").test(place));
  return name ? ST[name] : null;
}

const read = (f) => JSON.parse(readFileSync(path.join(DATA, "api", `${f}.json`), "utf8"));
const norm = (t) => t.toLowerCase().replace(/[-–|│@(].*$/, "").replace(/[^a-z ]/g, "").trim();
const pool = [];
for (const b of GH) for (const j of read(b).jobs ?? []) pool.push({ emp: b, src: "Greenhouse", id: String(j.id), title: j.title.trim(), place: j.location?.name ?? "", url: j.absolute_url });
for (const b of LV) for (const j of read(b)) pool.push({ emp: b, src: "Lever", id: j.id, title: j.text.trim(), place: `${j.categories?.location ?? ""} ${j.text}`, url: j.hostedUrl });
const seen = new Set();
for (const j of read("nyc")) {
  if (seen.has(j.job_id)) continue;
  seen.add(j.job_id);
  const body = [j.job_description, j.minimum_qual_requirements].filter(Boolean).join("\n");
  pool.push({ emp: "nyc", src: "NYC Open Data", id: j.job_id, title: j.business_title.trim(), place: "NY", body });
}
function kind(j) {
  if (j.emp === "nyc") return CITY.test(j.title) && !CITY_SKIP.test(j.title) ? "city" : null;
  if (MANAGER.test(j.title)) return null;
  return FOOD.test(j.title) && !/party host/i.test(j.title) ? "food" : PUBLIC.test(j.title) ? "public" : STORE.test(j.title) ? "store" : null;
}

const picked = [];
const counts = {};
for (const k of Object.keys(QUOTA)) {
  const taken = new Set();
  const per = {};
  const cands = shuffle(pool.filter((j) => kind(j) === k && stateOf(j.place)));
  counts[k] = cands.length;
  for (const j of cands) {
    if (picked.filter((p) => p.kind === k).length >= QUOTA[k]) break;
    const key = `${j.emp}|${norm(j.title)}`;
    if (taken.has(key) || (per[j.emp] ?? 0) >= MAX_PER_EMPLOYER[k]) continue;
    taken.add(key); per[j.emp] = (per[j.emp] ?? 0) + 1;
    picked.push({ ...j, kind: k });
  }
}
const order = shuffle(picked);
order.forEach((j, i) => { j.lid = `L${String(i + 1).padStart(2, "0")}`; j.state = stateOf(j.place); j.age_band = i % 2 ? "16-17" : "14-15"; });
console.log("pool", counts, "picked", order.length);

/* The extension's own page reader, bundled from the shipped source. */
const js = (await (await rolldown({ input: "extension/src/page.ts" })).generate({ format: "iife", name: "FJG" })).output[0].code;
const mask = (s) => s
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
  .replace(/(?:https?:\/\/|www\.)\S+/g, "[link]")
  .replace(/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g, "[phone]");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");

mkdirSync(path.join(DATA, "texts"), { recursive: true });
const browser = await chromium.launch();
const work = [...order];
async function worker() {
  const page = await browser.newPage();
  for (let j = work.shift(); j; j = work.shift()) {
    const file = path.join(DATA, "texts", `${j.lid}.txt`);
    if (!existsSync(file)) {
      try {
        if (j.body) await page.setContent(`<title>${esc(j.title)}</title><main><h1>${esc(j.title)}</h1><p>${esc(j.body)}</p></main>`);
        else { await page.goto(j.url, { waitUntil: "domcontentloaded", timeout: 20000 }); await page.waitForTimeout(700); }
        const r = await page.evaluate(`${js};FJG.readPage()`);
        writeFileSync(file, mask(r.text));
      } catch (e) { console.log(j.lid, "FAILED", String(e).slice(0, 120)); continue; }
    }
    const text = readFileSync(file, "utf8");
    j.chars = text.length;
    j.sha256 = createHash("sha256").update(text).digest("hex");
  }
  await page.close();
}
await Promise.all([worker(), worker(), worker()]);
await browser.close();

writeFileSync(path.join(DATA, "index-private.json"), JSON.stringify(order.map(({ body, ...j }) => j), null, 1));
mkdirSync("test-data/listing-test", { recursive: true });
const pub = order.map((j) => ({ id: j.lid, source: j.src, kind: j.kind, state: j.state, age_band: j.age_band, school_in_session: true, chars: j.chars, sha256: j.sha256 }));
writeFileSync("test-data/listing-test/sample.json", JSON.stringify({ seed: SEED, collected: "2026-12-23", pool: counts, listings: pub }, null, 1) + "\n");
for (const j of order) console.log(j.lid, j.kind, j.state, j.age_band, j.emp, "|", j.title, j.chars);
