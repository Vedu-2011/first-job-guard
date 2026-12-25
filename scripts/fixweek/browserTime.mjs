// Times "Fix my week" in headless Chromium with the CPU slowed 4 times (Chrome DevTools throttling). A slowed-down laptop, not a phone.
// Times are taken inside the page: from the click to the first frame that shows the answer. The wait to say "working" (30 ms) is included.
//   node scripts/fixweek/browserTime.mjs http://localhost:3073 [--save]
import os from "node:os";
import { chromium } from "@playwright/test";
import { weeksOf, writeJson } from "./load.mjs";
import { quantile } from "./score.mjs";

const base = process.argv[2];
const RATE = 4;
const RUNS = 5; // loads per week: the first tap after a page load is the one a visitor feels
const browser = await chromium.launch({ args: ["--mute-audio"] });
const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);

async function firstTap() {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  const button = page.getByRole("button", { name: "Fix my week" });
  await button.waitFor();
  await page.waitForTimeout(300);
  const ms = await button.evaluate((el) => new Promise((resolve) => {
    const panel = el.closest("section");
    const t0 = performance.now();
    const seen = new MutationObserver(() => {
      if (!panel.querySelector("textarea") && !/no hours for this week/.test(panel.textContent)) return;
      seen.disconnect();
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - t0)));
    });
    seen.observe(panel, { childList: true, subtree: true, characterData: true });
    el.click();
  }));
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  return ms;
}

// The sample week, and how long from opening the page to a fixed week on screen (tap, tap, bars done).
const sample = [];
const whole = [];
for (let i = 0; i < RUNS; i++) {
  await page.goto(`${base}/shifts`);
  await page.evaluate(() => localStorage.clear());
  const t0 = Date.now();
  await page.goto(`${base}/shifts`);
  await page.getByRole("button", { name: "Try a sample week" }).first().click();
  sample.push(await firstTap());
  await page.waitForTimeout(800);
  whole.push(Date.now() - t0);
}

// Practice weeks, put in the way the app stores them (lib/client/store.ts).
const practice = [];
for (const w of weeksOf("practice").slice(0, 30)) {
  const profile = { age_band: w.age < 16 ? "14-15" : "16-17", state: w.state, school_in_session: w.school_in_session };
  await page.evaluate((x) => { localStorage.setItem("fjg.profile", JSON.stringify(x.profile)); localStorage.setItem("fjg.shifts", JSON.stringify(x.shifts)); localStorage.removeItem("fjg.sample"); }, { profile, shifts: w.shifts });
  await page.goto(`${base}/shifts`);
  practice.push(await firstTap());
}
await browser.close();
const sum = (xs) => ({ n: xs.length, median_ms: Math.round(quantile(xs, 0.5)), p95_ms: Math.round(quantile(xs, 0.95)), max_ms: Math.round(Math.max(...xs)) });
const out = { note: "Headless Chromium with the CPU slowed 4 times: a slowed-down laptop, not a phone. Click to answer on screen.", when: new Date().toISOString(),
  cpu: os.cpus()[0].model, load_average: os.loadavg().map(Math.round), sample_week_tap: sum(sample), practice_weeks_tap: sum(practice), open_page_to_fixed_week: sum(whole) };
console.log(JSON.stringify(out, null, 1));
if (process.argv.includes("--save")) writeJson("BROWSER-TIME.json", out);
