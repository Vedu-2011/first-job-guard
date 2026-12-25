// Opens every public page in one window size and prints problems: console errors, blocked or failed requests, requests to other
// sites, accessibility (axe), sideways scroll and missing page tags. Usage: node scripts/check-pages.mjs <address> <width> [shots folder]
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const [base, width = "375", shots] = process.argv.slice(2);
const PATHS = ["", "/start", "/shifts", "/shifts/check", "/paystub", "/act", "/near-me", "/method", "/research", "/story", "/about", "/more", "/extension", "/extension/draft", "/privacy", "/no-such-page"];
const SITE = "https://first-job-guard.vercel.app";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: Number(width), height: width === "375" ? 812 : 900 }, reducedMotion: "reduce" });
await ctx.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {}; });
const links = new Set(); let bad = 0; const seen = { title: new Set(), canonical: new Set() };
const say = (p, x) => { bad += 1; console.log(`${p}  ${x}`); };
const queue = ["", "/es"].flatMap((l) => PATHS.map((p) => (l + p) || "/"));
async function visit(p) {
  const page = await ctx.newPage();
  const missing = p.endsWith("/no-such-page");
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !(missing && /404/.test(m.text()))) say(p, `console ${m.type()}: ${m.text().slice(0, 220)}`); });
  page.on("pageerror", (e) => say(p, `page error: ${e.message.slice(0, 200)}`));
  page.on("request", (r) => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.origin !== new URL(base).origin) say(p, `other site: ${r.url().slice(0, 120)}`); });
  page.on("requestfailed", (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText ?? "")) say(p, `failed: ${r.url().slice(0, 120)} ${r.failure()?.errorText}`); });
  const res = await page.goto(base + p, { waitUntil: "load" });
  await page.waitForTimeout(700);
  if (res.status() !== (missing ? 404 : 200)) say(p, `status ${res.status()}`);
  const t = await page.evaluate(() => ({
    title: document.title, canon: [...document.querySelectorAll('link[rel="canonical"]')].map((x) => x.href),
    desc: document.querySelector('meta[name="description"]')?.content, og: ["title", "description", "image", "url"].filter((k) => !document.querySelector(`meta[property="og:${k}"]`)),
    wide: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll("h1").length, privacy: !!document.querySelector('footer a[href$="/privacy"]'),
    links: [...document.querySelectorAll("a[href]")].map((a) => a.href),
  }));
  if (!missing) t.links.filter((h) => h.startsWith(base)).forEach((h) => links.add(h.split("#")[0]));
  if (!missing) {
    const wantCanon = (SITE + p).replace(/\/$/, ""); const gotCanon = (t.canon[0] || "").replace(/\/$/, "");
    if (t.canon.length !== 1 || gotCanon !== wantCanon) say(p, `canonical ${JSON.stringify(t.canon)}`);
    if (seen.title.has(t.title)) say(p, `same title as another page: ${t.title}`); seen.title.add(t.title);
  }
  if (!t.title || !t.desc) say(p, "no title or description");
  if (t.og.length && !missing) say(p, `no og: ${t.og.join(", ")}`);
  if (t.wide > 0) say(p, `scrolls sideways by ${t.wide}px`);
  if (t.h1 !== 1) say(p, `${t.h1} h1`);
  if (!t.privacy) say(p, "no privacy link in the footer");
  for (const v of (await new AxeBuilder({ page }).analyze()).violations) say(p, `axe ${v.impact} ${v.id} x${v.nodes.length}: ${v.nodes[0].target}`);
  if (shots && /privacy|^\/$/.test(p)) await page.screenshot({ path: `${shots}/${width}${p.replace(/\//g, "_")}.png`, fullPage: p !== "/" });
  await page.close();
}
await Promise.all([0, 1].map(async () => { for (let p; (p = queue.shift()); ) await visit(p); }));
for (const l of links) { const r = await ctx.request.get(l); if (r.status() !== 200) say("link", `${r.status()} ${l}`); }
await browser.close();
console.log(`${width}: ${bad} problems, ${links.size} internal links followed`);
