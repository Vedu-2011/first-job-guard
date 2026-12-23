// Records the short looping clips of the REAL app that the home page shows (hero tile + the tile row).
// Every frame is a 2x screenshot taken at a scripted scroll position, so the clips are sharp and loop cleanly.
// Needs a server (dev or `next start`) and ffmpeg. Run: node scripts/record-clips.mjs [baseUrl]
// Output: public/clips/<name>.mp4 (H.264, no sound) + public/clips/<name>.jpg (poster = first frame).
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3070";
const OUT = "public/clips";
const FPS = 24;
const CRF = "29";
mkdirSync(OUT, { recursive: true });

// stops: CSS selector + index of the element to bring near the top; "top" = page top. hold/move in seconds.
const CLIPS = [
  { name: "check", path: "/shifts", view: [390, 260], out: 600, stops: [["top"], [".shift", 1], [".shift .finding", 1], [".shift", 3]] },
  { name: "shifts", path: "/shifts", view: [400, 500], out: 480, stops: [["top"], [".shift", 1], [".shift", 3]] },
  { name: "paystub", path: "/paystub", view: [400, 500], out: 480, stops: [["top"], [".tbl-pay", 0], [".finding", 0]] },
  { name: "story", path: "/story", view: [400, 500], out: 480, click: "See a sample story", stops: [["top"], ["#story-results", 0], [".finding", 1]] },
  { name: "act", path: "/act", view: [400, 500], out: 480, stops: [["top"], [".draft", 0], [".you-send", 0]] },
  { name: "near", path: "/near-me", view: [400, 500], out: 480, zip: "94601", stops: [["top"], [".stat", 0], [".bars", 0]] },
  { name: "es", path: "/es/shifts", view: [400, 500], out: 480, stops: [["top"], [".shift", 1], [".shift", 3]] },
];
const HOLD = 1.0;
const MOVE = 1.1;
const TOP_GAP = 14;
// clean frame: no floating bars over the content, nothing mid-animation
const CLEAN_CSS = `.tabs,.band,.skip,nextjs-portal{display:none!important} main{padding-top:10px!important} .sticky-cta{position:static!important}
body::before,body::after{display:none!important} *{animation:none!important;transition:none!important;scroll-behavior:auto!important}`;

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

async function loadSample(page) {
  await page.goto(`${BASE}/shifts`);
  await page.getByRole("button", { name: "Try a sample week" }).first().click();
  await page.goto(`${BASE}/paystub`);
  await page.getByRole("button", { name: /Try Maya's sample paystub/ }).first().click({ timeout: 3000 }).catch(() => {});
}

// Optional: only some clips, e.g. `node scripts/record-clips.mjs http://localhost:3070 story,paystub`
const only = process.argv[3]?.split(",");

const browser = await chromium.launch();
for (const clip of CLIPS.filter((c) => !only || only.includes(c.name))) {
  const [width, height] = clip.view;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await loadSample(page);
  await page.goto(`${BASE}${clip.path}`);
  await page.waitForLoadState("networkidle");
  if (clip.zip) {
    await page.getByLabel(/California ZIP code/).fill(clip.zip);
    await page.getByText(new RegExp(`ZIP ${clip.zip} is in`)).waitFor();
  }
  if (clip.click) await page.getByRole("button", { name: clip.click }).click();
  await page.addStyleTag({ content: CLEAN_CSS });
  await page.evaluate(() => document.fonts.ready);
  const ys = await page.evaluate(({ stops, gap }) => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return stops.map(([sel, i]) => {
      if (sel === "top") return 0;
      const el = document.querySelectorAll(sel)[i ?? 0];
      if (!el) throw new Error(`no element for ${sel}[${i}]`);
      return Math.max(0, Math.min(max, Math.round(el.getBoundingClientRect().top + window.scrollY - gap)));
    });
  }, { stops: clip.stops, gap: TOP_GAP });
  const loop = [...ys, ys[0]]; // ends where it starts
  const dir = mkdtempSync(join(tmpdir(), `clip-${clip.name}-`));
  let frame = 0;
  const shot = async (y) => {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.screenshot({ path: join(dir, `${String(frame++).padStart(4, "0")}.jpg`), type: "jpeg", quality: 92 });
  };
  for (let s = 0; s < loop.length - 1; s++) {
    for (let f = 0; f < HOLD * FPS; f++) await shot(loop[s]);
    for (let f = 0; f < MOVE * FPS; f++) await shot(loop[s] + (loop[s + 1] - loop[s]) * ease((f + 1) / (MOVE * FPS)));
  }
  await ctx.close();
  const outH = Math.round((clip.out * height) / width / 2) * 2;
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "%04d.jpg"),
    "-vf", `scale=${clip.out}:${outH}:flags=lanczos`, "-c:v", "libx264", "-preset", "slow", "-crf", CRF, "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", "-an", join(OUT, `${clip.name}.mp4`)]);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", join(dir, "0000.jpg"), "-vf", `scale=${clip.out}:${outH}:flags=lanczos`, "-q:v", "4", join(OUT, `${clip.name}.jpg`)]);
  console.log(`${clip.name}: ${frame} frames, stops ${ys.join(" → ")}`);
}
await browser.close();
