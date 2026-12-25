import { test, expect, chromium, type BrowserContext, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";

/**
 * The real extension, loaded with --load-extension, on SAVED copies of listings (made-up employers):
 * one fine, one with hazardous tasks for a 16-year-old, one too vague, three with a form on the page (job 620). Build first: EXT_TEST=1 node scripts/build-extension.mjs
 */
const EXT = path.resolve("extension/dist-test");
const LISTINGS = path.resolve("test-data/listings");
const PORT = 3072;
const SHOTS = process.env.SHOTS === "1";

/** Chrome gives an unpacked extension an id made from its folder path (sha256 → first 32 hex → letters a–p). */
const extensionId = (dir: string) =>
  createHash("sha256").update(dir).digest("hex").slice(0, 32).split("").map((c) => String.fromCharCode(97 + parseInt(c, 16))).join("");

const SITE_PORT = 3071; // EXT_SITE of the test build
let server: Server;
let site: Server;
/** Every address the stand-in site was asked for: proves the facts never reach the server. */
const siteHits: string[] = [];
let ctx: BrowserContext;

test.beforeAll(async () => {
  server = createServer((req, res) => {
    const name = path.basename((req.url ?? "/").split("?")[0]);
    let body: Buffer | null = null;
    try { body = readFileSync(path.join(LISTINGS, name)); } catch { body = null; }
    if (body === null || !name.endsWith(".html")) { res.writeHead(404).end("not found"); return; }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(body);
  }).listen(PORT, "127.0.0.1");
  // A stand-in for the site so the draft tab really loads. Port 3071 must be free while this runs.
  site = createServer((req, res) => {
    siteHits.push(req.url ?? ""); res.writeHead(200, { "content-type": "text/html" }).end("<title>site</title>"); });
  site.on("error", () => undefined);
  site.listen(SITE_PORT, "127.0.0.1");
  ctx = await chromium.launchPersistentContext("", {
    channel: "chromium",
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
});

test.afterAll(async () => {
  await ctx?.close();
  server?.close();
  site?.close();
});

async function openPopup(file: string): Promise<{ listing: Page; popup: Page }> {
  const listing = await ctx.newPage();
  await listing.goto(`http://127.0.0.1:${PORT}/${file}`);
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 380, height: 900 });
  await popup.goto(`chrome-extension://${extensionId(EXT)}/popup.html`);
  const tabId = await popup.evaluate(async (f) => {
    const tabs = await chrome.tabs.query({ url: `http://127.0.0.1/*${f}` } as never);
    return tabs[0]?.id ?? null;
  }, file);
  expect(tabId, "listing tab found").not.toBeNull();
  await popup.goto(`chrome-extension://${extensionId(EXT)}/popup.html?tab=${tabId}`);
  return { listing, popup };
}

async function setProfile(popup: Page, age: string, state: string, school = true) {
  await popup.locator("#age").selectOption(age);
  await popup.locator("#state").selectOption(state);
  if ((await popup.locator("#school").isChecked()) !== school) await popup.locator("#school").click();
}

async function shot(popup: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync("public/extension", { recursive: true });
  await popup.locator("main").screenshot({ path: `public/extension/${name}.png` });
}

test("fine listing: a 15-year-old in California, school in session → Looks OK", async () => {
  const { listing, popup } = await openPopup("fine-cashier.html");
  await setProfile(popup, "14-15", "CA");
  await popup.locator("#check").click();
  await expect(popup.locator(".stamp")).toHaveText("Looks OK");
  await expect(popup.locator(".facts")).toContainText("Cashier");
  await expect(popup.locator(".facts")).toContainText("4:00 PM–7:00 PM (weekdays)");
  await expect(popup.locator(".facts")).toContainText("9:00 AM–3:00 PM (weekends)");
  await shot(popup, "shot-ok");
  await listing.close();
  await popup.close();
});

test("hazard listing: a 16-year-old in Texas → May break a rule, with rule, quote and official source", async () => {
  const { listing, popup } = await openPopup("hazard-deli.html");
  await setProfile(popup, "16-17", "TX");
  await popup.locator("#check").click();
  await expect(popup.locator(".stamp")).toHaveText("May break a rule");
  const items = popup.locator(".item-may_break");
  await expect(items.filter({ hasText: "food slicer" })).toHaveCount(1);
  await expect(items.filter({ hasText: "baler" })).toHaveCount(1);
  await expect(popup.locator(".quote").first()).toContainText("“");
  const hrefs = await popup.locator(".item-may_break a.source").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const h of hrefs) expect(h).toMatch(/^https:\/\/(www\.)?(ecfr\.gov|dol\.gov)/);
  await shot(popup, "shot-hazard");

  // Draft button opens the site's draft page with the facts after "#" (never the listing text or title; the server sees no facts).
  const [draftPage] = await Promise.all([ctx.waitForEvent("page"), popup.locator("#draft").click()]);
  await draftPage.waitForURL(/\/extension\/draft#/);
  expect(siteHits.filter((u) => u.startsWith("/extension/draft"))).toEqual(["/extension/draft"]);
  const url = new URL(draftPage.url());
  expect(url.pathname).toBe("/extension/draft");
  const facts = new URLSearchParams(url.hash.slice(1));
  expect(facts.get("a")).toBe("16-17");
  expect(facts.get("s")).toBe("TX");
  expect(facts.get("t")).toContain("food_slicer");
  expect(facts.get("t")).toContain("baler_compactor");
  expect(facts.get("j")).toBeNull();
  expect(draftPage.url()).not.toMatch(/Brightway|Deli/i);
  await draftPage.close();
  // One tap to the "Someone's pushing me to work more" page; nothing about the listing goes with it (job 670).
  const [helpPage] = await Promise.all([ctx.waitForEvent("page"), popup.locator("#pushed").click()]);
  await helpPage.waitForURL(/\/pushed$/);
  await helpPage.close();
  await listing.close();
  await popup.close();
});

test("the apply form under a listing is left out, and the page isn't changed (job 620)", async () => {
  const { listing, popup } = await openPopup("apply-form.html");
  const before = await listing.locator("body").innerHTML();
  await setProfile(popup, "14-15", "CA");
  await popup.locator("#check").click();
  await expect(popup.locator(".stamp")).toHaveText("Looks OK");
  await expect(popup.locator(".facts")).toContainText("Cashier");
  await expect(popup.locator(".facts")).not.toContainText(/driving|forklift/i);
  expect(await listing.locator("body").innerHTML()).toBe(before);
  await listing.close();
  await popup.close();
});

test("a listing that sits inside a page-wide form is still read (job 620)", async () => {
  const { listing, popup } = await openPopup("page-in-form.html");
  await setProfile(popup, "16-17", "TX");
  await popup.locator("#check").click();
  await expect(popup.locator(".stamp")).toHaveText("May break a rule");
  await expect(popup.locator(".item-may_break").first()).toContainText("food slicer");
  await listing.close();
  await popup.close();
});

test("duties inside the same form as the applicant fields are kept, the questions are left out (job 620)", async () => {
  const { listing, popup } = await openPopup("form-with-duties.html");
  await setProfile(popup, "16-17", "TX");
  await popup.locator("#check").click();
  await expect(popup.locator(".stamp")).toHaveText("May break a rule");
  await expect(popup.locator(".item-may_break").first()).toContainText("food slicer");
  await expect(popup.locator("body")).not.toContainText(/forklift/i);
  await listing.close();
  await popup.close();
});

test("vague listing → Can't tell", async () => {
  const { listing, popup } = await openPopup("vague-team.html");
  await setProfile(popup, "16-17", "TX");
  await popup.locator("#check").click();
  await expect(popup.locator(".stamp")).toHaveText("Can't tell");
  await expect(popup.locator(".item-cant_tell")).toContainText("doesn't name tasks or shift times");
  await listing.close();
  await popup.close();
});

test("Spanish, settings remembered, and the pasted-text path", async () => {
  const { listing, popup } = await openPopup("hazard-deli.html");
  await popup.locator("#lang").click();
  await expect(popup.locator("#title")).toHaveText("¿Este trabajo está bien para mi edad?");
  await popup.reload();
  await expect(popup.locator("#title")).toHaveText("¿Este trabajo está bien para mi edad?");
  await expect(popup.locator("#state")).toHaveValue("TX");
  await popup.locator("#paste-toggle").click();
  await popup.locator("#paste-text").fill("Line cook. You will run the meat slicer and the deep fryer. Shifts 5pm to 11pm, up to 30 hours per week.");
  await popup.locator("#check-pasted").click();
  await expect(popup.locator(".stamp")).toHaveText("Puede romper una regla");
  await popup.locator("#lang").click();
  await listing.close();
  await popup.close();
});

test("a page the extension can't read shows a friendly message and the paste box", async () => {
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extensionId(EXT)}/popup.html?tab=999999`);
  await popup.locator("#check").click();
  await expect(popup.locator("#status")).toContainText("can't read this page");
  await expect(popup.locator("#paste")).toHaveAttribute("open", "");
  await popup.close();
});
