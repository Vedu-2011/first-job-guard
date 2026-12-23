/**
 * Draws the 30 made-up schedules and paystubs (docs.mjs) and writes the answer key.
 * digital/ = 20 pictures made to look like phone photos (tilt, shadow, blur, stains), saved like the app saves an upload: longest side 1600 or less, JPEG 85.
 * print/ = 10 clean pages for Vedhanth to print and photograph.
 * Usage: node scripts/photo-test/render.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { PAYSTUBS, SCHEDULES, answerKey } from "./docs.mjs";

const OUT = "test-data/photo";
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dow = (d) => DAY[new Date(`${d}T00:00Z`).getUTCDay()];
const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
const mdy = (d) => `${md(d)}/${d.slice(0, 4)}`;
const parts = (t) => { const [h, m] = t.split(":").map(Number); return { h: h % 12 || 12, m: String(m).padStart(2, "0"), pm: h >= 12 }; };
const t12 = (t) => { const p = parts(t); return `${p.h}:${p.m} ${p.pm ? "PM" : "AM"}`; };
const tShort = (t) => { const p = parts(t); return `${p.h}${p.m === "00" ? "" : `:${p.m}`}${p.pm ? "p" : "a"}`; };
const usd = (n) => `$${n.toFixed(2)}`;
const cents = (n) => Math.round(n * 100) / 100;
const cover = (d) => (d.smudge ? `<i class="stain"></i>` : `<i class="thumb"></i>`);

/** Shows a value, or covers it when the answer key says it can't be read. */
const cell = (d, field, value) => (d.hide?.includes(field) ? cover(d) : value);

const LOOKS = {
  table(s) {
    const head = `<tr><th>Date<th>Start<th>End${s.breaks ? "<th>Unpaid break" : ""}<th>Duty</tr>`;
    const rows = s.rows.map(([d, a, b, k, w], i) => {
      // One thumb covers the end of the row, so only the first hidden cell draws it; the others are left blank under it.
      const c = (f, v) => (s.cut && f !== "end" && s.hide.includes(`${i}.${f}`) ? "" : cell(s, `${i}.${f}`, v));
      const brk = s.breaks ? `<td>${c("break_min", `${k} min`)}` : "";
      return `<tr><td>${dow(d)} ${s.year ? mdy(d) : md(d)}<td>${c("start", t12(a))}<td>${c("end", t12(b))}${brk}<td>${c("tasks", w)}</tr>`;
    });
    return `<h1>${s.shop}</h1><h2>Schedule for ${s.person}</h2><table>${head}${rows.join("")}</table>`;
  },
  cards(s) {
    const rows = s.rows.map(([d, a, b, , w]) => `<div class="card"><b>${dow(d)}, ${mdy(d)}</b><p>${t12(a)} to ${t12(b)}</p><small>${w}</small></div>`);
    return `<h1>My shifts</h1><h2>${s.shop}, ${s.person}</h2>${rows.join("")}`;
  },
  board(s) {
    const rows = s.rows.map(([d, a, b, , w], i) =>
      `<p class="ink">${dow(d)} ${s.year ? mdy(d) : md(d)}: ${cell(s, `${i}.start`, tShort(a))} - ${cell(s, `${i}.end`, tShort(b))}, ${w.toLowerCase()}</p>`);
    return `<h1>${s.person}'s week</h1><h2>${s.shop}</h2>${rows.join("")}`;
  },
  text(s) {
    const rows = s.rows.map(([d, a, b, , w]) => `<p class="bub">${dow(d)} ${md(d)}, ${tShort(a)} to ${tShort(b)}. ${w}.</p>`);
    return `<h2>Manager, ${s.shop}</h2><p class="bub">Hi ${s.person}! Here is your schedule for next week:</p>${rows.join("")}<p class="bub me">Got it, thanks!</p>`;
  },
  grid(s) {
    const first = new Date(`${s.rows[0][0]}T00:00Z`);
    const monday = first.getTime() - ((first.getUTCDay() + 6) % 7) * 864e5;
    const days = Array.from({ length: 7 }, (_, i) => new Date(monday + i * 864e5).toISOString().slice(0, 10));
    const mine = new Map(s.rows.map((r) => [r[0], r]));
    const other = (n) => days.map((_, i) => ((i * 3 + n * 2) % 4 < 2 ? `${9 + ((n + i) % 3)}a-${3 + ((n * 2 + i) % 4)}p` : "off"));
    const rows = s.others.map((name, n) => ({ name, cells: other(n), me: false }));
    rows.splice(1, 0, { name: `${s.person} (me)`, me: true, cells: days.map((d) => (mine.has(d) ? `${tShort(mine.get(d)[1])}-${tShort(mine.get(d)[2])}` : "off")) });
    const head = `<tr><th>Name${days.map((d) => `<th>${dow(d)}<br>${mdy(d)}`).join("")}</tr>`;
    const body = rows.map((r) => `<tr class="${r.me ? "mine" : ""}"><td>${r.name}${r.cells.map((x) => `<td>${x}`).join("")}</tr>`).join("");
    return `<h1>${s.shop}: week of ${mdy(days[0])}</h1><table class="grid">${head}${body}</table>`;
  },
};

function stub(p) {
  const otPay = cents(p.ot * p.rate * 1.5);
  const ytd = (n) => (p.ytd ? `<td class="r">${usd(n * p.ytd)}` : "");
  const row = (label, hours, rate, now, n, cls = "") => `<tr class="${cls}"><td>${label}<td>${hours}<td>${rate}<td class="r">${now}${ytd(n)}</tr>`;
  const head = (a, b) => `<tr><th>${a}<th>Hours<th>Rate<th>${b}${p.ytd ? "<th>Year to date" : ""}</tr>`;
  const regular = row("Regular", cell(p, "hours", p.hours.toFixed(2)), cell(p, "rate", usd(p.rate)), usd(p.gross - otPay), p.gross - otPay);
  // When the overtime hours are stained, the overtime pay is left blank so the hours can't be worked out from it.
  const ot = row("Overtime", cell(p, "ot_hours", p.ot.toFixed(2)), p.ot ? usd(cents(p.rate * 1.5)) : "", p.hide?.includes("ot_hours") ? "" : usd(otPay), otPay);
  const ded = p.ded.map(([label, amount]) => row(label, "", "", usd(amount), amount)).join("");
  const gross = (label) => row(label, "", "", usd(p.gross), p.gross, "sum");
  const net = (label) => row(label, "", "", cell(p, "net", usd(p.net)), p.net, "sum");
  const top = `<h1>${p.shop}</h1><h2>Employee: ${p.person}</h2>`;
  if (p.look === "strip") return `<div class="cap">EARNINGS STATEMENT</div>${top}<p>PAY PERIOD ${mdy(p.start)} - ${mdy(p.end)}</p><table>${head("Earnings", "This period")}${regular}${ot}${gross("Gross pay")}${ded}${net("Net pay")}</table>`;
  if (p.look === "modern") {
    const big = `<div class="big"><span>Total earned<br><b>${usd(p.gross)}</b></span><span>Hourly rate<br><b>${cell(p, "rate", usd(p.rate))}</b></span></div>`;
    return `${top}<p>Pay period: ${mdy(p.start)} to ${mdy(p.end)}</p>${big}<table>${head("Item", "Current")}${regular}${ot}${ded}${net("Take-home pay")}</table>`;
  }
  return `${top}<p>Period beginning ${mdy(p.start)}<br>Period ending ${mdy(p.end)}</p><table>${head("Description", "Current")}${regular}${ot}${gross("Gross")}${ded}${net("Net")}</table>`;
}

const CSS = `
* { box-sizing: border-box; margin: 0 }
#desk { width: 1200px; height: 1500px; display: grid; place-items: center; position: relative; overflow: hidden }
.photo #desk { background: linear-gradient(120deg, #8a6a4a, #a98660 40%, #7b5c3f) }
#doc { width: 1000px; min-height: 760px; padding: 60px 56px; background: #fdfcf8; color: #1c1c22; font: 27px/1.5 Helvetica, Arial, sans-serif; position: relative }
.photo #doc { box-shadow: 0 18px 50px #0007 }
h1 { font-size: 38px } h2 { font-size: 28px; font-weight: 500; margin: 6px 0 30px }
table { width: 100%; border-collapse: collapse; margin-top: 26px; font-size: 25px }
td, th { padding: 15px 9px; text-align: left; position: relative } th { background: #e6e4da }
tr:nth-child(odd) td { background: #f4f2ea } td.r { text-align: right } .sum td { font-weight: 700 }
.grid { font-size: 18px } .grid td, .grid th { padding: 16px 5px } .mine td { background: #ffe58a !important; font-weight: 700 }
.cards #doc { background: #eef1f7 } .card { background: #fff; border-radius: 18px; padding: 26px 30px; margin: 20px 0 } .card p { font-size: 34px }
.board #doc { background: #fbfdfd; font-family: "Bradley Hand", "Marker Felt", "Noteworthy", cursive; color: #16357a } .board h1 { font-size: 54px }
.ink { font-size: 42px; margin: 30px 0 }
.text #doc { background: #fff } .bub { background: #e7e7ec; border-radius: 26px; padding: 20px 28px; margin: 16px 0; width: fit-content; font-size: 30px }
.me { background: #1f7cf2; color: #fff; margin-left: auto }
.strip #doc { font-family: "Courier New", monospace; font-size: 23px } .strip table { font-size: 22px } .cap { letter-spacing: 6px; margin-bottom: 20px }
.big { display: flex; gap: 60px; margin: 26px 0 } .big b { font-size: 40px }
.stain { display: inline-block; width: 130px; height: 48px; margin: -10px 0; border-radius: 48% 55% 45% 60%; background: radial-gradient(#4d2f18, #5e3b20 70%, #70492b); vertical-align: middle }
.thumb { position: absolute; left: -14px; top: -4px; width: 620px; height: 330px; border-radius: 120px 0 0 90px; background: radial-gradient(circle at 40% 30%, #dba383, #b97c5c); z-index: 5 }
.shade::after { content: ""; position: absolute; inset: 0; background: linear-gradient(75deg, #0000 35%, #0006 62%, #0003) }`;

function html(d) {
  const photo = d.set === "digital";
  const tilt = d.tilt ? `rotate(${d.tilt}deg) perspective(2600px) rotateX(7deg)` : "none";
  const style = photo ? `transform: ${tilt}; filter: blur(${d.blur ?? 0}px)` : "";
  const body = d.kind === "schedule" ? LOOKS[d.look](d) : stub(d);
  return `<!doctype html><style>${CSS}</style><body class="${d.look}${photo ? " photo" : ""}"><div id="desk" class="${photo && d.shade ? "shade" : ""}"><div id="doc" style="${style}">${body}</div></div>`;
}

for (const f of ["digital", "print"]) mkdirSync(`${OUT}/${f}`, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 1500 } });
const all = [...SCHEDULES, ...PAYSTUBS];
for (const d of all) {
  await page.setContent(html(d));
  if (d.set === "digital") await page.screenshot({ path: `${OUT}/digital/${d.id}.jpg`, type: "jpeg", quality: 85 });
  else await page.pdf({ path: `${OUT}/print/${d.id}.pdf`, width: "8.5in", height: "11in", scale: 0.66, printBackground: true, pageRanges: "1" });
}
if (process.argv[2]) {
  // Contact sheets for a quick look by eye.
  const { readFileSync } = await import("node:fs");
  const dig = all.filter((d) => d.set === "digital");
  for (let i = 0; i < dig.length; i += 6) {
    const imgs = dig.slice(i, i + 6).map((d) => `<img width=560 src="data:image/jpeg;base64,${readFileSync(`${OUT}/digital/${d.id}.jpg`).toString("base64")}">`);
    await page.setViewportSize({ width: 1700, height: 1420 });
    await page.setContent(`<body style="margin:0">${imgs.join("")}`);
    await page.screenshot({ path: `${process.argv[2]}/sheet${i / 6}.png` });
  }
}
await browser.close();
writeFileSync(`${OUT}/answer-key.json`, `${JSON.stringify(answerKey(), null, 1)}\n`);
console.log("drawn", all.length);
