// Dev helper: screenshots of the home page at given scroll positions, plus how well the headline fills the width.
// usage: node scripts/look.mjs <out prefix> [path=/] [width=1440] [height=900] [scrollY,scrollY,...]
import { chromium } from "playwright";
const [prefix = "/tmp/look", path = "/", w = "1440", h = "900", ys = "0"] = process.argv.slice(2);
const PORT = process.env.PORT ?? "3116";
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("console error:", m.text()); });
await page.goto(`http://localhost:${PORT}${path}`, { waitUntil: "networkidle" });
await page.waitForTimeout(4200);
const fit = await page.evaluate(() => {
  const box = document.querySelector(".fx-claim");
  if (!box) return null;
  const inner = box.getBoundingClientRect().width;
  const measure = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = document.createRange(); r.selectNodeContents(el); return Math.round(r.getBoundingClientRect().width); };
  return { inner: Math.round(inner), l2: measure(".fx-l2"), card: Math.round(document.querySelector(".fx-hero .tc")?.getBoundingClientRect().width ?? 0), docH: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - window.innerWidth };
});
console.log(path, w, JSON.stringify(fit));
for (const y of ys.split(",")) {
  await page.mouse.move(Number(w) / 2, Number(h) / 2);
  await page.evaluate(async (to) => {
    const from = window.scrollY, steps = Math.max(1, Math.round(Math.abs(to - from) / 120));
    for (let i = 1; i <= steps; i++) { window.scrollTo(0, from + ((to - from) * i) / steps); await new Promise((r) => setTimeout(r, 30)); }
  }, Number(y));
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${prefix}-${y}.png` });
}
await browser.close();
