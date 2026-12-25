import type { Profile } from "@/lib/schema";
import { AGE_BANDS } from "@/lib/schema";
import type { Lang } from "@/lib/rules/format";
import { PICKABLE_STATES, stateName } from "@/lib/states";
import { readListing } from "@/lib/listing/read";
import { checkListing, rangeLabel, weeklyFor, type ListingItem, type ListingResult } from "@/lib/listing/check";
import { translateCite } from "@/lib/rules/live/adapt";
import { encodeCheck } from "@/lib/listing/share";
import { t } from "@/lib/i18n";
import { readPage } from "./page";
import { S } from "./strings";

/**
 * The popup: reads the open job page only when asked, runs the site's rule engine on it in the browser and shows the answer.
 * No network calls, no AI, no tracking. Settings (age, state, school, language) stay in chrome.storage.local.
 */

interface Settings { age_band: Profile["age_band"]; state: string; school: boolean; lang: Lang }
const KEY = "fjg-settings";
const MIN_TEXT = 60;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

function defaults(): Settings {
  const month = new Date().getMonth();
  return {
    age_band: "16-17", state: "", school: !(month >= 5 && month <= 7),
    lang: navigator.language.toLowerCase().startsWith("es") ? "es" : "en",
  };
}

async function loadSettings(): Promise<Settings> {
  try {
    const raw = (await chrome.storage.local.get(KEY))[KEY] as Partial<Settings> | undefined;
    const d = defaults();
    if (!raw) return d;
    return {
      age_band: AGE_BANDS.includes(raw.age_band as Profile["age_band"]) ? (raw.age_band as Profile["age_band"]) : d.age_band,
      state: typeof raw.state === "string" && (raw.state === "" || PICKABLE_STATES.includes(raw.state)) ? raw.state : d.state,
      school: typeof raw.school === "boolean" ? raw.school : d.school,
      lang: raw.lang === "es" || raw.lang === "en" ? raw.lang : d.lang,
    };
  } catch {
    return defaults();
  }
}

let settings: Settings = defaults();
let last: { result: ListingResult; title: string } | null = null;

const save = () => chrome.storage.local.set({ [KEY]: settings }).catch(() => undefined);
const profile = (): Profile => ({ age_band: settings.age_band, state: settings.state, school_in_session: settings.school });

function fillForm() {
  const s = S[settings.lang];
  document.documentElement.lang = settings.lang;
  $("title").textContent = s.title;
  $("age-label").textContent = s.age;
  $("state-label").textContent = s.state;
  $("school-label").textContent = s.school;
  $("check").textContent = s.check;
  $("paste-toggle").textContent = s.paste;
  $("paste-label").textContent = s.pasteLabel;
  $("check-pasted").textContent = s.checkPasted;
  $("privacy").textContent = s.privacy;
  const lang = $("lang");
  lang.textContent = s.lang;
  lang.setAttribute("aria-label", s.langLabel);

  const age = $<HTMLSelectElement>("age");
  age.replaceChildren(...AGE_BANDS.map((b) => {
    const o = el("option", undefined, s.ages[b]);
    o.value = b;
    o.selected = b === settings.age_band;
    return o;
  }));
  const st = $<HTMLSelectElement>("state");
  const none = el("option", undefined, s.pickState);
  none.value = "";
  st.replaceChildren(none, ...PICKABLE_STATES.map((c) => {
    const o = el("option", undefined, stateName(c));
    o.value = c;
    return o;
  }));
  st.value = settings.state;
  $<HTMLInputElement>("school").checked = settings.school;
}

function status(msg: string) {
  const n = $("status");
  n.textContent = msg;
  n.hidden = msg === "";
}

/** "Official source: Texas rule · …" in the picked language. The app's own notes ("My check") aren't a source, so only the link is named. */
function sourceLabel(cite: string, lang: Lang): string {
  return cite.includes(" · ") ? `${S[lang].source}: ${translateCite(cite, lang)}` : S[lang].source;
}

function itemBlock(i: ListingItem, lang: Lang): HTMLElement {
  const li = el("li", `item item-${i.verdict}`);
  const tag = el("span", "chip", S[lang].verdict[i.verdict]);
  li.append(tag, el("p", "item-text", i.text[lang]));
  if (i.why[lang] && i.why[lang] !== i.text[lang]) li.append(el("p", "item-why", i.why[lang]));
  if (i.quote) {
    const q = el("blockquote", "quote");
    q.append(el("span", "quote-label", `${S[lang].quote}: `), document.createTextNode(`“${i.quote}”`));
    li.append(q);
  }
  if (i.url) {
    const a = el("a", "source", sourceLabel(i.cite, lang));
    a.href = i.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    li.append(a);
  }
  return li;
}

function factsBlock(r: ListingResult, lang: Lang): HTMLElement {
  const s = S[lang];
  const box = el("section", "facts");
  box.setAttribute("aria-label", s.found);
  box.append(el("h2", "facts-title", s.found));
  const dl = el("dl");
  const tasks = r.facts.tasks.filter((k) => k !== "other").map((k) => t(lang).tasks[k]).join(", ");
  const times = r.facts.ranges.map((x) => `${rangeLabel(x, lang)} (${s[x.days]})`).join(" · ");
  const week = weeklyFor(r.facts, settings.school);
  const rows: [string, string][] = [
    [s.tasks, tasks || s.none],
    [s.times, times || s.none],
    [s.week, week === null ? s.none : String(week)],
  ];
  for (const [k, v] of rows) dl.append(el("dt", undefined, k), el("dd", undefined, v));
  box.append(dl);
  return box;
}

function render() {
  const out = $("result");
  if (!last) { out.replaceChildren(); out.hidden = true; return; }
  const { result: r, title } = last;
  const lang = settings.lang;
  const s = S[lang];
  const head = el("div", `verdict verdict-${r.verdict}`);
  head.append(el("p", "stamp", s.verdict[r.verdict]));
  if (title) head.append(el("p", "job", title));
  head.append(el("p", "lead", settings.age_band === "18+" ? s.adult : s.lead[r.verdict]));
  const kids: HTMLElement[] = [head];
  if (r.asks_older !== null) kids.push(el("p", "note", s.asksOlder(r.asks_older)));
  const list = el("ul", "items");
  for (const i of r.items) list.append(itemBlock(i, lang));
  if (r.items.length) kids.push(list);
  kids.push(factsBlock(r, lang));
  const draft = el("button", "btn btn-ink", s.draft);
  draft.type = "button";
  draft.id = "draft";
  draft.addEventListener("click", openDraft);
  kids.push(draft);
  if (r.verdict === "may_break") {
    const help = el("button", "btn btn-white", s.pushed);
    help.type = "button";
    help.id = "pushed";
    help.addEventListener("click", () => { chrome.tabs.create({ url: `${__SITE__}${lang === "es" ? "/es" : ""}/pushed` }).catch(() => undefined); });
    kids.push(help);
  }
  out.replaceChildren(...kids);
  out.hidden = false;
  head.setAttribute("tabindex", "-1");
  head.focus();
}

function runCheck(text: string, title: string) {
  const facts = readListing(text);
  last = { result: checkListing(facts, profile()), title };
  render();
}

function openDraft() {
  if (!last) return;
  // Facts only (no listing text, no job title), after "#" so they never reach the server.
  const q = encodeCheck({ profile: profile(), facts: last.result.facts, lang: settings.lang });
  const path = settings.lang === "es" ? "/es/extension/draft" : "/extension/draft";
  chrome.tabs.create({ url: `${__SITE__}${path}#${q}` }).catch(() => undefined);
}

async function targetTab(): Promise<number | null> {
  // Tests open the popup as a normal page and pass the job tab with ?tab=<id>.
  const forced = Number(new URLSearchParams(location.search).get("tab"));
  if (Number.isInteger(forced) && forced > 0) return forced;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

async function checkPage() {
  const s = S[settings.lang];
  status(s.checking);
  try {
    const id = await targetTab();
    if (id === null) throw new Error("no tab");
    const [res] = await chrome.scripting.executeScript({ target: { tabId: id }, func: readPage });
    const page = res?.result;
    if (!page || page.text.trim().length < MIN_TEXT) { status(s.tooShort); openPaste(); return; }
    status("");
    runCheck(page.text, page.title);
  } catch {
    status(s.cantRead);
    openPaste();
  }
}

function openPaste() {
  const d = $<HTMLDetailsElement>("paste");
  d.open = true;
}

function rerun() {
  if (!last) return;
  last = { result: checkListing(last.result.facts, profile()), title: last.title };
  render();
}

async function main() {
  settings = await loadSettings();
  fillForm();
  $<HTMLSelectElement>("age").addEventListener("change", (e) => {
    settings = { ...settings, age_band: (e.target as HTMLSelectElement).value as Profile["age_band"] };
    save(); rerun();
  });
  $<HTMLSelectElement>("state").addEventListener("change", (e) => {
    settings = { ...settings, state: (e.target as HTMLSelectElement).value };
    save(); rerun();
  });
  $<HTMLInputElement>("school").addEventListener("change", (e) => {
    settings = { ...settings, school: (e.target as HTMLInputElement).checked };
    save(); rerun();
  });
  $("lang").addEventListener("click", () => {
    settings = { ...settings, lang: settings.lang === "en" ? "es" : "en" };
    save(); fillForm(); render();
  });
  $("check").addEventListener("click", () => void checkPage());
  $("check-pasted").addEventListener("click", () => {
    const text = $<HTMLTextAreaElement>("paste-text").value;
    if (text.trim().length < MIN_TEXT) { status(S[settings.lang].tooShort); return; }
    status("");
    runCheck(text, "");
  });
}

void main();
