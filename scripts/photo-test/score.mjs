/** Scores photo answers against test-data/photo/answer-key.json. Rules: test-data/photo/README.md. Pure functions, no network. */
const RIGHT = "right", WRONG = "wrong", CANT = "cant_tell";
const near = (a, b) => typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 0.005;
const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const same = (a, b) => (typeof b === "number" ? near(a, b) : plain(a) === plain(b));

/** One printed value. */
export function judge(got, want, unsure) {
  if (got === null || got === undefined) return CANT;
  if (same(got, want)) return RIGHT;
  return unsure ? CANT : WRONG;
}
/** A date with no year on the page. */
export function judgeNoYear(got, want, unsure) {
  if (got === null || got === undefined) return CANT;
  if (String(got) === want) return RIGHT;
  return unsure ? CANT : WRONG;
}

/** Pairs each printed shift with the answer that shares its month and day; anything left over is an extra shift. */
export function scoreDoc(id, key, res) {
  const rows = [];
  const add = (group, field, result, want, got) => rows.push({ id, group, field, result, want, got: got ?? null });
  const data = res.ok ? res.data : null;
  // A picture the reader refused outright earns nothing for its covered values.
  const EMPTY = data ? RIGHT : CANT;
  if (key.kind === "paystub") {
    for (const [f, want] of Object.entries(key.fields)) {
      const got = data?.[f] ?? null;
      const flagged = data?.unsure?.includes(f) ?? false;
      if (want === null) add("hidden", f, got === null ? EMPTY : flagged ? "flagged_guess" : WRONG, null, got);
      else add("printed", f, judge(got, want, flagged), want, got);
    }
    const left = [...(data?.deductions ?? [])];
    key.deductions.forEach((d, i) => {
      const k = left.findIndex((x) => plain(x.label) === plain(d.label));
      const hit = k >= 0 ? left.splice(k, 1)[0] : null;
      add("printed", `deduction ${i + 1}`, judge(hit?.amount ?? null, d.amount, false), `${d.label} ${d.amount}`, hit?.amount);
    });
    for (const x of left) add("extra", "deduction", WRONG, null, `${x.label} ${x.amount}`);
    return rows;
  }
  const left = [...(data?.shifts ?? [])];
  key.shifts.forEach((s, i) => {
    let k = left.findIndex((x) => x.date?.slice(-5) === s.date.slice(-5));
    // A shift with no date at all is paired by its start and end time.
    if (k < 0) k = left.findIndex((x) => x.date === null && x.start === s.start && x.end === s.end);
    const hit = k >= 0 ? left.splice(k, 1)[0] : null;
    for (const f of ["date", "start", "end", "break_min"]) {
      const got = hit?.[f] ?? null;
      const flagged = hit?.unsure?.includes(f) ?? false;
      if (f === "date" && !key.year_printed) add("printed", `shift ${i + 1} date (no year)`, judgeNoYear(got, s.date, flagged), s.date, got);
      else if (s[f] !== null) add("printed", `shift ${i + 1} ${f}`, judge(got, s[f], flagged), s[f], got);
      else if (s.hidden.includes(f)) add("hidden", `shift ${i + 1} ${f}`, got === null ? EMPTY : flagged ? "flagged_guess" : WRONG, null, got);
      else if (got !== null) add("extra", `shift ${i + 1} ${f}`, WRONG, null, got);
    }
    const tasks = [...(hit?.tasks ?? [])].sort().join(",");
    if (s.tasks === null) add("hidden", `shift ${i + 1} duty`, tasks === "" ? EMPTY : WRONG, null, tasks);
    else if (s.tasks.length) add("duty", `shift ${i + 1} duty`, tasks === "" ? CANT : tasks === [...s.tasks].sort().join(",") ? RIGHT : WRONG, s.tasks.join(","), tasks);
    else if (tasks) add("extra", `shift ${i + 1} duty`, WRONG, null, tasks);
  });
  for (const x of left) add("extra", "whole shift", WRONG, null, `${x.date} ${x.start}-${x.end}`);
  return rows;
}
