// A copy of ~/Hackathons/_coord/design/scripts/study.mjs, patched to record WITH the GPU (so WebGL and blur are smooth)
// and to act like a person: wait for the load intro, move the mouse, scroll the whole page at a steady speed.
// usage: node scripts/study-gpu.mjs <url> <outdir> [seconds=15] [width=1440] [height=900]
//   then: ffmpeg -i <outdir>/raw.webm -vf fps=2 <outdir>/f-%03d.jpg     (1 frame every 0.5 s)
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const [url, out, secondsArg = "15", wArg = "1440", hArg = "900"] = process.argv.slice(2);
if (!url || !out) { console.error("usage: node scripts/study-gpu.mjs <url> <outdir> [seconds] [width] [height]"); process.exit(1); }
const SECONDS = Number(secondsArg), W = Number(wArg), H = Number(hArg);
const INTRO_MS = 3200; // watch the load intro before scrolling
const STEP_MS = 16;
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: out, size: { width: W, height: H } } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const t0 = Date.now();
await page.goto(url, { waitUntil: "load", timeout: 60000 });
const loadMs = Date.now() - t0;
await page.mouse.move(W * 0.3, H * 0.6);
await page.waitForTimeout(INTRO_MS / 2);
await page.mouse.move(W * 0.72, H * 0.7, { steps: 30 }); // the clock leans toward the cursor
await page.waitForTimeout(INTRO_MS / 2 - 500);

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
const scrollMs = SECONDS * 1000 - INTRO_MS - 600;
// time-based: each wheel call takes a different time, so send whatever distance is due by now
const start = Date.now();
let sent = 0;
while (sent < total) {
  const due = Math.min(total, (total * (Date.now() - start)) / scrollMs);
  await page.mouse.wheel(0, due - sent);
  sent = due;
  await page.waitForTimeout(STEP_MS);
}
await page.waitForTimeout(600);
const gpu = await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  const ext = gl?.getExtension("WEBGL_debug_renderer_info");
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
});
const video = page.video();
await ctx.close();
const raw = await video.path();
fs.renameSync(raw, path.join(out, "raw.webm"));
await browser.close();
console.log(JSON.stringify({ loadMs, trimStartSeconds: (loadMs / 1000).toFixed(2), scrolled: Math.round(total), gpu, errors }));
