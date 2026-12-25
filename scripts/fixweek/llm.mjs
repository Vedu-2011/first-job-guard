// The plain AI the solver is compared with: one frozen prompt, no rule table. Pure helpers here; the paid calls are in runLlm.mjs.
import fs from "node:fs";

export const MODEL = "claude-opus-5-6";
export const MAX_TOKENS = 16000;
export const PRICE = { in: 4 / 1e6, out: 20 / 1e6, batch: 0.5 };
const TEMPLATE = fs.readFileSync(new URL("./prompt.txt", import.meta.url), "utf8");
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const NAMES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "Washington, D.C.", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };

export function promptFor(w) {
  const line = (s) => `- ${s.id}: ${DAYS[new Date(s.date + "T00:00:00Z").getUTCDay()]} ${s.date}, ${s.start} to ${s.end}${s.end <= s.start ? " (the next day)" : ""}${s.break_min ? `, ${s.break_min}-minute unpaid break` : ", no break"}`;
  if (!NAMES[w.state]) throw new Error(`no name for state ${w.state}`);
  return TEMPLATE.replace("{{AGE}}", String(w.age)).replace("{{STATE}}", NAMES[w.state])
    .replace("{{SCHOOL}}", w.school_in_session ? "in session Monday to Friday, 8:00 to 15:00, this week and next week; no school on Saturday or Sunday" : "summer vacation, no school this week or next week")
    .replace("{{SHIFTS}}", w.shifts.map(line).join("\n"));
}

export const SCHEMA = {
  type: "object", additionalProperties: false, required: ["shifts"],
  properties: { shifts: { type: "array", items: {
    type: "object", additionalProperties: false, required: ["id", "start", "end", "dropped"],
    properties: { id: { type: "string" }, start: { type: "string" }, end: { type: "string" }, dropped: { type: "boolean" } },
  } } },
};

export const requestFor = (w, effort) => ({
  model: MODEL, max_tokens: MAX_TOKENS, output_config: { effort, format: { type: "json_schema", schema: SCHEMA } },
  messages: [{ role: "user", content: promptFor(w) }],
});

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
/** The answer as one entry per shift ({start,end} or null = dropped), or a reason it can't be read. */
export function readAnswer(text, w) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, why: "not JSON" }; }
  const list = obj?.shifts;
  if (!Array.isArray(list)) return { ok: false, why: "no shifts" };
  if (list.length !== w.shifts.length || new Set(list.map((x) => x?.id)).size !== list.length) return { ok: false, why: "shift missing, added or doubled" };
  const out = [];
  for (const s of w.shifts) {
    const x = list.find((y) => y?.id === s.id);
    if (!x) return { ok: false, why: "shift missing, added or doubled" };
    if (x.dropped === true) { out.push(null); continue; }
    if (!CLOCK.test(x.start) || !CLOCK.test(x.end)) return { ok: false, why: "bad clock time" };
    const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const start = min(x.start);
    const end = min(x.end);
    out.push({ start, end: end > start ? end : end + 1440 });
  }
  return { ok: true, times: out };
}

export const costOf = (usage) => ((usage?.input_tokens ?? 0) * PRICE.in + (usage?.output_tokens ?? 0) * PRICE.out) * PRICE.batch;
