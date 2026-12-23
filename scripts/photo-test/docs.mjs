/**
 * G9.3: 30 made-up schedules and paystubs with known answers. Every teen, shop and number here is invented.
 * `hide` lists fields the picture smudges, cuts off or crosses out: the true answer for those is "can't read" (null).
 * Shift row: [date, start, end, break minutes or null, printed duty words, task codes]
 */
const S = (id, set, look, person, shop, rows, more = {}) => ({ id, kind: "schedule", set, look, person, shop, rows, ...more });
export const SCHEDULES = [
  S("S01", "digital", "table", "Priya N.", "Corner Kettle Cafe", [["2026-12-07", "15:30", "19:00", 0, "Register", ["cashier"]], ["2026-12-09", "15:30", "18:30", 0, "Register", ["cashier"]], ["2026-12-12", "09:00", "15:00", 30, "Stock shelves", ["stocking"]]], { year: true, breaks: true }),
  S("S02", "digital", "table", "Marcus T.", "Pinefield Grocery", [["2026-12-14", "16:00", "21:30", 30, "Stock shelves", ["stocking"]], ["2026-12-16", "16:00", "20:15", 15, "Cardboard baler", ["baler_compactor"]], ["2026-12-19", "10:00", "18:00", 30, "Register", ["cashier"]], ["2026-12-20", "12:00", "17:00", 0, "Stock shelves", ["stocking"]]], { year: true, breaks: true, tilt: 4, shade: true }),
  S("S03", "digital", "cards", "Lena O.", "Dockside Scoops", [["2027-01-04", "16:15", "20:00", null, "Register", ["cashier"]], ["2027-01-06", "16:15", "20:00", null, "Register", ["cashier"]], ["2027-01-09", "11:00", "19:30", null, "Mop floors", ["cleaning"]]], { year: true }),
  S("S04", "digital", "board", "Theo", "Bluebird Bakery", [["2027-01-11", "15:45", "18:45", null, "Register", ["cashier"]], ["2027-01-14", "15:45", "19:15", null, "Baking", ["baking"]], ["2027-01-16", "07:00", "13:30", null, "Baking", ["baking"]]], { year: false, tilt: -3 }),
  S("S05", "digital", "text", "Ana", "Juniper Street Diner", [["2027-01-18", "17:00", "22:00", null, "Register", ["cashier"]], ["2027-01-20", "17:00", "21:30", null, "Register", ["cashier"]], ["2027-01-23", "08:00", "14:00", null, "Clean tables", ["cleaning"]]], { year: false }),
  S("S06", "digital", "table", "Jonah K.", "Maple Yard Deli", [["2026-12-21", "10:00", "16:00", 30, "Meat slicer", ["food_slicer"]], ["2026-12-22", "10:00", "17:45", 30, "Register", ["cashier"]], ["2026-12-26", "12:00", "20:30", 45, "Meat slicer", ["food_slicer"]]], { year: true, breaks: true, hide: ["1.end"], smudge: true, tilt: -2 }),
  S("S07", "digital", "grid", "Sofia R.", "Harbor Lane Toys", [["2026-12-08", "15:00", "19:00", null, "", []], ["2026-12-10", "16:30", "20:30", null, "", []], ["2026-12-12", "09:30", "17:30", null, "", []], ["2026-12-13", "11:00", "16:00", null, "", []]], { year: true, others: ["Devon P.", "Kit W.", "Rosa L."] }),
  S("S08", "digital", "grid", "Eli B.", "Northgate Hardware", [["2027-01-05", "16:00", "20:00", null, "", []], ["2027-01-07", "16:00", "21:00", null, "", []], ["2027-01-09", "08:00", "16:30", null, "", []]], { year: true, others: ["Mina C.", "Omar D.", "June F.", "Pat G."], tilt: 3, blur: 0.9, shade: true }),
  S("S09", "digital", "table", "Grace M.", "Sunny Lot Car Wash", [["2027-01-12", "15:30", "18:30", 0, "Hand wash", ["cleaning"]], ["2027-01-13", "15:30", "18:30", 0, "Hand wash", ["cleaning"]], ["2027-01-16", "09:00", "17:00", 60, "Register", ["cashier"]]], { year: true, breaks: true, hide: ["2.end", "2.break_min", "2.tasks"], cut: true, blur: 0.7 }),
  S("S10", "digital", "board", "Dev", "Rocket Pizza Shed", [["2026-12-15", "17:00", "21:00", null, "Dough mixer", ["dough_mixer"]], ["2026-12-18", "17:00", "23:15", null, "Register", ["cashier"]], ["2026-12-19", "12:00", "20:00", null, "Dough mixer", ["dough_mixer"]]], { year: false, hide: ["0.start"], smudge: true, tilt: 5, shade: true }),
  S("S11", "print", "table", "Nora V.", "Willow Bend Market", [["2027-01-04", "15:30", "19:30", 0, "Register", ["cashier"]], ["2027-01-07", "15:30", "20:00", 15, "Stock shelves", ["stocking"]], ["2027-01-10", "10:00", "17:00", 30, "Register", ["cashier"]]], { year: true, breaks: true }),
  S("S12", "print", "board", "Caleb", "Little Fern Cafe", [["2027-01-05", "16:00", "19:00", null, "Register", ["cashier"]], ["2027-01-08", "16:00", "21:45", null, "Clean tables", ["cleaning"]], ["2027-01-09", "08:30", "15:00", null, "Register", ["cashier"]]], { year: true }),
  S("S13", "print", "grid", "Imani S.", "Stonebridge Books", [["2027-01-12", "15:45", "19:45", null, "", []], ["2027-01-14", "15:45", "19:45", null, "", []], ["2027-01-16", "10:00", "18:00", null, "", []]], { year: true, others: ["Lou H.", "Bea J.", "Sam Q."] }),
  S("S14", "print", "table", "Owen L.", "Redwood Sandwich Co", [["2027-01-11", "16:30", "21:00", 30, "Meat slicer", ["food_slicer"]], ["2027-01-13", "16:30", "20:30", 0, "Register", ["cashier"]], ["2027-01-17", "11:00", "19:00", 30, "Meat slicer", ["food_slicer"]]], { year: false, breaks: true, hide: ["1.end"], smudge: true }),
  S("S15", "print", "cards", "Tess A.", "Moonrise Cinema", [["2027-01-15", "17:15", "23:00", null, "Register", ["cashier"]], ["2027-01-16", "13:00", "21:30", null, "Mop floors", ["cleaning"]], ["2027-01-18", "12:00", "18:00", null, "Register", ["cashier"]]], { year: true }),
];

/** Paystub: hours × rate + overtime = gross unless `gross` is given; net = gross − deductions. `ytd` prints a year-to-date column as a trap. */
const P = (id, set, look, person, shop, start, end, rate, hours, ot, ded, more = {}) => {
  const cents = (n) => Math.round(n * 100) / 100;
  const gross = more.gross ?? cents(rate * hours + (ot ?? 0) * rate * 1.5);
  const net = cents(gross - ded.reduce((a, d) => a + d[1], 0));
  return { id, kind: "paystub", set, look, person, shop, start, end, rate, hours, ot, ded, gross, net, ...more };
};
export const PAYSTUBS = [
  P("P01", "digital", "classic", "Priya N.", "Corner Kettle Cafe", "2026-11-30", "2026-12-13", 16.5, 22.5, 0, [["Social Security", 23.02], ["Medicare", 5.38]]),
  P("P02", "digital", "classic", "Marcus T.", "Pinefield Grocery", "2026-11-22", "2026-12-05", 15.25, 31.75, 0, [["Federal income tax", 12.4], ["Social Security", 30.02], ["Medicare", 7.02]], { ytd: 9, tilt: 3, shade: true }),
  P("P03", "digital", "modern", "Lena O.", "Dockside Scoops", "2026-12-01", "2026-12-15", 14, 28, 0, [["Social Security", 24.3], ["Medicare", 5.68], ["Uniform", 35]], { ytd: 7 }),
  P("P04", "digital", "strip", "Theo", "Bluebird Bakery", "2026-12-07", "2026-12-20", 17.13, 40, 6.5, [["Social Security", 52.84], ["Medicare", 12.36], ["State tax", 9.1]], { tilt: -4 }),
  P("P05", "digital", "modern", "Ana", "Juniper Street Diner", "2026-11-16", "2026-11-29", 13.5, 19.25, 0, [["Social Security", 16.11], ["Medicare", 3.77], ["Cash register shortage", 18.5]], { blur: 0.8 }),
  P("P06", "digital", "classic", "Jonah K.", "Maple Yard Deli", "2026-12-06", "2026-12-19", 15, 36.5, 0, [["Social Security", 33.95], ["Medicare", 7.94]], { ytd: 12, hide: ["rate"], smudge: true, tilt: -2 }),
  P("P07", "digital", "strip", "Sofia R.", "Harbor Lane Toys", "2026-12-01", "2026-12-15", 16, 24, 0, [["Social Security", 23.81], ["Medicare", 5.57]], { gross: 368, ytd: 5 }),
  P("P08", "digital", "classic", "Eli B.", "Northgate Hardware", "2026-11-23", "2026-12-06", 15.75, 40, 3.25, [["Federal income tax", 21.6], ["Social Security", 43.82], ["Medicare", 10.25], ["Tool deposit", 25]], { ytd: 11, blur: 1, tilt: 4, shade: true }),
  P("P09", "digital", "modern", "Grace M.", "Sunny Lot Car Wash", "2026-12-07", "2026-12-20", 14.35, 21, 0, [["Social Security", 18.68], ["Medicare", 4.37]], { hide: ["net"], cut: true }),
  P("P10", "digital", "strip", "Dev", "Rocket Pizza Shed", "2026-12-13", "2026-12-26", 7.25, 29.5, 0, [["Social Security", 13.26], ["Medicare", 3.1], ["Meals", 24]], { hide: ["hours"], smudge: true, tilt: 2, shade: true }),
  P("P11", "print", "classic", "Nora V.", "Willow Bend Market", "2026-12-14", "2026-12-27", 16.75, 26.5, 0, [["Social Security", 27.52], ["Medicare", 6.44]], { ytd: 6 }),
  P("P12", "print", "modern", "Caleb", "Little Fern Cafe", "2026-12-16", "2026-12-31", 15.5, 33.25, 0, [["Social Security", 31.95], ["Medicare", 7.47], ["Apron", 12]]),
  P("P13", "print", "strip", "Imani S.", "Stonebridge Books", "2026-12-07", "2026-12-20", 18.07, 40, 2.5, [["Federal income tax", 26.05], ["Social Security", 49.02], ["Medicare", 11.46]], { ytd: 10 }),
  P("P14", "print", "classic", "Owen L.", "Redwood Sandwich Co", "2026-12-20", "2027-01-02", 14.5, 30, 0, [["Social Security", 26.97], ["Medicare", 6.31], ["Broken dishes", 15.25]], { ytd: 8, hide: ["ot_hours"], smudge: true }),
  P("P15", "print", "modern", "Tess A.", "Moonrise Cinema", "2026-12-21", "2027-01-03", 15.9, 27.75, 0, [["Social Security", 27.36], ["Medicare", 6.4]]),
];

/** What a perfect reader returns. null = not on the page or can't be read. */
export function answerKey() {
  const out = {};
  for (const s of SCHEDULES) {
    out[s.id] = {
      kind: s.kind, set: s.set, year_printed: s.year,
      shifts: s.rows.map(([date, start, end, brk, , tasks], i) => {
        const h = (f) => s.hide?.includes(`${i}.${f}`);
        return { date, start: h("start") ? null : start, end: h("end") ? null : end, break_min: h("break_min") || !s.breaks ? null : brk, tasks: h("tasks") ? null : tasks, hidden: (s.hide ?? []).filter((x) => x.startsWith(`${i}.`)).map((x) => x.slice(2)) };
      }),
    };
  }
  for (const p of PAYSTUBS) {
    const f = { period_start: p.start, period_end: p.end, rate: p.rate, hours: p.hours, ot_hours: p.ot, gross: p.gross, net: p.net, employer: p.shop };
    for (const h of p.hide ?? []) f[h] = null;
    out[p.id] = { kind: p.kind, set: p.set, fields: f, hidden: p.hide ?? [], deductions: p.ded.map(([label, amount]) => ({ label, amount })) };
  }
  return out;
}
