import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["/", "/start", "/shifts", "/shifts/check", "/paystub", "/act", "/near-me", "/method", "/research", "/about", "/more",
  "/story", "/es", "/es/shifts", "/es/paystub", "/es/act", "/es/research", "/es/story"];

async function seriousViolations(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}

async function loadMaya(page: Page, lang: "en" | "es" = "en") {
  await page.goto(lang === "en" ? "/shifts" : "/es/shifts");
  await page.getByRole("button", { name: lang === "en" ? "Try a sample week" : "Probar una semana de ejemplo" }).first().click();
}

test.describe("axe: 0 serious/critical", () => {
  for (const path of PAGES) {
    test(`empty ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });
  }
  for (const path of ["/shifts", "/paystub", "/act", "/es/shifts", "/es/act"]) {
    test(`with Maya ${path}`, async ({ page }) => {
      await loadMaya(page, path.startsWith("/es") ? "es" : "en");
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });
  }
});

test("home tells the story with the sample label", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your boss has");
  await expect(page.getByText("SAMPLE — made-up teen").first()).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto("/es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Tu jefe también");
});

test("Maya's week: 2 may break, weekly 25.5+ of 18, law link", async ({ page }) => {
  await loadMaya(page);
  await expect(page).toHaveURL(/\/shifts$/);
  await expect(page.getByText("2 may break a rule · 3 look OK · 1 can't tell")).toBeVisible();
  await expect(page.getByText("25.5+ h of 18 h")).toBeVisible();
  const law = page.getByRole("link", { name: /Read the law · .*read 2026-12-19/ }).first();
  await expect(law).toHaveAttribute("href", /^https:\/\//);
});

test("Maya's paystub: may be owed $25.38", async ({ page }) => {
  await loadMaya(page);
  await page.goto("/paystub");
  await expect(page.getByText("You may be owed $25.38")).toBeVisible();
});

test("act drafts a message the person sends", async ({ page }) => {
  await loadMaya(page);
  await page.goto("/act");
  const draft = page.getByLabel("Your message (you can edit it)");
  await expect(draft).toContainText("Tue, Jan 12: shift ends at 11:30 PM (allowed until 7:00 PM)");
  await expect(page.getByText("You send it. The app never does.")).toBeVisible();
  await page.getByRole("button", { name: /File with the labor office/ }).click();
  await expect(draft).toContainText("Facts for my complaint");
  await expect(page.getByRole("link", { name: /official complaint page/ })).toHaveAttribute("href", "https://www.dol.gov/agencies/whd/contact/complaints");
});

test("keyboard: start → shifts → act", async ({ page }) => {
  await page.goto("/start");
  const press = async (name: string | RegExp) => {
    const target = page.getByRole("button", { name }).or(page.getByRole("link", { name })).first();
    await target.focus();
    await expect(target).toBeFocused();
    await page.keyboard.press("Enter");
  };
  await press("14–15");
  await page.getByLabel("State").focus();
  await page.keyboard.press("Tab");
  await press("Next");
  await press("Yes, school weeks");
  await expect(page.getByRole("heading", { name: "Got it." })).toBeVisible();
  await press("Check my shifts");
  await expect(page).toHaveURL(/\/shifts$/);
  await press("Add a shift");
  await page.getByLabel("Date").fill("2027-01-12");
  await page.getByLabel("Start").fill("16:00");
  await page.getByLabel("End", { exact: true }).fill("21:00");
  await page.getByLabel("End", { exact: true }).press("Tab");
  await press("Save shift");
  await expect(page.getByText(/1 may break a rule/)).toBeVisible();
  await press("What can I do about this?");
  await expect(page).toHaveURL(/\/act$/);
  await expect(page.getByLabel("Your message (you can edit it)")).toContainText("Tue, Jan 12");
});

test("offline: shift log still works", async ({ page, context }) => {
  await page.goto("/shifts");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole("button", { name: "Try a sample week" }).first().click();
  await expect(page.getByText(/may break a rule ·/)).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Maya's week" })).toBeVisible();
  await expect(page.getByText("You're offline. Your shift log still works.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Add a shift" }).click();
  await page.getByLabel("Date").fill("2027-01-13");
  await page.getByLabel("Start").fill("16:00");
  await page.getByLabel("End", { exact: true }).fill("18:00");
  await page.getByRole("button", { name: "Save shift" }).click();
  await expect(page.getByText("Wed, Jan 13 · school day")).toBeVisible();
  await context.setOffline(false);
});

test("photo read (demo, no AI key): review shows every field, flags the missing end time, passes axe", async ({ page }) => {
  await page.goto("/shifts/check");
  await page.locator('input[type="file"]:not([capture])').setInputFiles({
    name: "made-up-schedule.jpg", mimeType: "image/jpeg", buffer: Buffer.from("made-up image bytes"),
  });
  await expect(page.getByText("Demo read (no AI key set)")).toBeVisible();
  await expect(page.locator("fieldset")).toHaveCount(6);
  await expect(page.locator("#r5-end")).toHaveClass(/unsure/);
  expect(await seriousViolations(page)).toEqual([]);
});

test("near me: a California ZIP finds its county, a state pick shows that state", async ({ page }) => {
  await page.goto("/near-me");
  await page.getByLabel(/California ZIP code/).fill("94601");
  await expect(page.getByText(/ZIP 94601 is in Alameda County/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Alameda County" })).toBeVisible();
  await expect(page.getByText(/dataset 10362/)).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await page.getByLabel(/California ZIP code/).fill("10001");
  await expect(page.getByText(/I don't have that ZIP/)).toBeVisible();
  await page.getByLabel("State").selectOption("TX");
  await expect(page.getByText(/All of Texas/)).toBeVisible();
});

test("home and research show the official trend with its source", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("5,272").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "See the chart" })).toHaveAttribute("href", /dol\.gov/);
  await page.goto("/research");
  await expect(page.getByText("1,393").first()).toBeVisible();
  await expect(page.getByText(/Source: U\.S\. Department of Labor yearly chart/).first()).toBeVisible();
});

test("story (demo, no AI key): facts to confirm, then code verifies the proposal with a law link", async ({ page }) => {
  await loadMaya(page);
  await page.goto("/story");
  await page.getByLabel("What happened at work?").fill("My manager has me close every Friday till 11.");
  await page.getByRole("button", { name: "Read my story" }).click();
  await expect(page.getByRole("heading", { name: "Here's what I understood" })).toBeVisible();
  await page.getByRole("button", { name: "Yes, that's right — check it" }).click();
  await expect(page.getByRole("heading", { name: "What the rules say" })).toBeVisible();
  await expect(page.getByText("May break a rule").first()).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});

test("home flagship: app clips link to the real pages, nothing overflows sideways, and the page passes axe after scrolling", async ({ page }) => {
  await page.goto("/");
  const reel = page.locator("[data-reel]");
  await expect(reel.getByRole("link")).toHaveCount(5);
  await expect(reel.getByRole("link", { name: /Paystub/ })).toHaveAttribute("href", "/paystub");
  await expect(page.locator(".fx-tile video")).toHaveAttribute("poster", "/clips/check.jpg");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 600) { await page.mouse.wheel(0, 600); await page.waitForTimeout(60); }
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(await seriousViolations(page)).toEqual([]);
});

test("home with reduced motion: everything is shown at once, nothing is pinned, clips stay still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".fx-claim-show")).toBeVisible();
  await expect(page.getByText("May break a rule").first()).toBeVisible();
  await expect(page.locator("[data-punch]")).not.toHaveClass(/is-pinned/);
  for (const step of await page.locator("[data-punch] .fx-step-h").all()) await expect(step).toBeVisible();
  expect(await page.locator(".fx-tile video").evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
});
