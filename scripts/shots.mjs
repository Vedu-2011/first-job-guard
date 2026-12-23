// Gallery screenshots: every page at 375 and 1440 with Maya's sample filled in.
// Needs `npm run build` and a server on 3070 (npx next start -p 3070). Run: node scripts/shots.mjs [baseUrl] [outDir]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3070";
const OUT = process.argv[3] ?? "docs/screenshots/r2";
mkdirSync(OUT, { recursive: true });
const SIZES = [["375", { width: 375, height: 812 }], ["1440", { width: 1440, height: 900 }]];
const PAGES = [
  ["home", "/"], ["start", "/start"], ["shifts", "/shifts"], ["shifts-check", "/shifts/check"], ["paystub", "/paystub"],
  ["act", "/act"], ["near-me", "/near-me"], ["method", "/method"], ["research", "/research"], ["about", "/about"], ["more", "/more"],
  ["es-home", "/es"], ["es-shifts", "/es/shifts"],
];

const browser = await chromium.launch();
for (const [size, viewport] of SIZES) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/shifts`);
  await page.getByRole("button", { name: "Try a sample week" }).first().click();
  await page.goto(`${BASE}/paystub`);
  // Loading the sample week may already fill the stub; click only if the button is still there.
  await page.getByRole("button", { name: /Try Maya's sample paystub/ }).first().click({ timeout: 3000 }).catch(() => {});
  for (const [name, path] of PAGES) {
    await page.goto(`${BASE}${path}`);
    await page.waitForLoadState("networkidle");
    if (name === "near-me") {
      await page.getByLabel(/California ZIP code/).fill("94601");
      await page.getByText(/ZIP 94601 is in/).waitFor();
    }
    await page.waitForTimeout(400);
    // The phone tab bar is fixed; in a full-page picture it would float mid-page, so pin it to the page bottom.
    await page.addStyleTag({ content: ".tabs, .sticky-cta{position:static !important}" });
    // The how-it-works page lists all 371 rules (tens of thousands of pixels): picture only the top.
    const clip = name === "method" ? { x: 0, y: 0, width: viewport.width, height: size === "375" ? 2400 : 1800 } : undefined;
    await page.screenshot({ path: `${OUT}/${name}-${size}.png`, fullPage: true, ...(clip ? { clip } : {}) });
  }
  await ctx.close();
}
await browser.close();
console.log(`shots → ${OUT}`);
