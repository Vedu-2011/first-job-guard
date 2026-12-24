import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { en } from "../../lib/i18n/en";
import { es } from "../../lib/i18n/es";

const PAGES = ["/", "/start", "/shifts", "/shifts/check", "/paystub", "/act", "/near-me", "/method", "/research", "/about", "/more",
  "/story", "/es", "/es/shifts", "/es/paystub", "/es/act", "/es/research", "/es/story", "/es/about"];

async function seriousViolations(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}

async function loadMaya(page: Page, lang: "en" | "es" = "en") {
  await page.goto(lang === "en" ? "/shifts" : "/es/shifts");
  await page.getByRole("button", { name: lang === "en" ? "Try a sample week" : "Probar una semana de ejemplo" }).first().click();
}

/** "" when the focused control is fully on screen and nothing that sticks to the bottom covers it; else what is wrong. */
function clearOfBars(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement!, r = el.getBoundingClientRect();
    const tops = [...document.querySelectorAll<HTMLElement>(".tabs, .sticky-cta")]
      .filter((bar) => ["fixed", "sticky"].includes(getComputedStyle(bar).position) && bar.offsetHeight > 0)
      .map((bar) => bar.getBoundingClientRect().top);
    const floor = Math.min(innerHeight, ...tops);
    return r.top >= 0 && r.bottom <= floor + 1 ? "" : `${el.textContent?.trim()}: ${Math.round(r.top)} to ${Math.round(r.bottom)}, floor ${Math.round(floor)}`;
  });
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
  await expect(page.getByText("2 shifts and this week's total hours may break a rule · 3 shifts look OK · 1 shift I can't tell")).toBeVisible();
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

test("offline: a sample flagged shift still drafts a message (job 060, jg4 fix 1)", async ({ page, context }) => {
  await page.goto("/shifts");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole("button", { name: "Try a sample week" }).first().click();
  await expect(page.getByText(/may break a rule ·/)).toBeVisible();
  await page.goto("/act");
  await expect(page.getByLabel("Your message (you can edit it)")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  const draft = page.getByLabel("Your message (you can edit it)");
  await expect(draft).toContainText("Tue, Jan 12: shift ends at 11:30 PM (allowed until 7:00 PM)");
  await page.getByRole("button", { name: /File with the labor office/ }).click();
  await expect(draft).toContainText("Facts for my complaint");
  await context.setOffline(false);
});

test("offline: a photo read says it needs internet, in plain words (job 060, jg4 fix 2)", async ({ page, context }) => {
  await page.goto("/shifts/check");
  await expect(page.locator("main h1")).toBeVisible();
  await context.setOffline(true);
  await page.locator('input[type="file"]:not([capture])').setInputFiles({
    name: "made-up-schedule.jpg", mimeType: "image/jpeg", buffer: Buffer.from("made-up image bytes"),
  });
  await expect(page.getByText("Photo checks need internet. You can type it in instead.")).toBeVisible();
  await expect(page.getByText("Something went wrong")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/Error:|at \w+ \(/);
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

test("photo with no year: month and day are kept, the year is asked for once, then the shifts save (job 620)", async ({ page }) => {
  const shift = { start: "16:00", end: "19:00", break_min: null, tasks: [], unsure: ["date"] };
  await page.route("**/api/read-schedule", (r) => r.fulfill({ json: { ok: true, demo: false, data: { readable: true,
    shifts: [{ ...shift, date: "12-30" }, { ...shift, date: "01-02" }] } } }));
  for (const [path, words, label, first] of [
    ["/es/shifts/check", "Leí 30 de diciembre. Agrega el año arriba.", es.camera.yearLabel, es.camera.yearFirst],
    ["/shifts/check", "I read December 30. Add the year above.", en.camera.yearLabel, en.camera.yearFirst],
  ] as const) {
    await page.goto(path);
    await page.locator('input[type="file"]:not([capture])').setInputFiles({ name: "made-up.jpg", mimeType: "image/jpeg", buffer: Buffer.from("made-up image bytes") });
    await expect(page.getByText(words)).toBeVisible();
    await expect(page.locator("#r0-date")).toHaveValue("");
    expect(await seriousViolations(page)).toEqual([]);
    await page.locator("main .btn-ink").click();
    await expect(page.locator("main").getByRole("alert")).toHaveText(first);
    await page.getByLabel(label).fill("2026");
    await expect(page.locator("#r0-date")).toHaveValue("2026-12-30");
    await expect(page.locator("#r1-date")).toHaveValue("2027-01-02");
    await expect(page.locator("main .unsure")).toHaveCount(0);
  }
  await page.locator("#r0-date").fill("2026-12-31");
  await expect(page.locator("#r1-date")).toHaveValue("2027-01-02");
  await page.locator("main .btn-ink").click();
  await page.waitForURL(/\/shifts$/);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toMatch(/2026-12-31[\s\S]*2027-01-02|2027-01-02[\s\S]*2026-12-31/);
});

test("paystub photo with no year asks for it once (job 620)", async ({ page }) => {
  await page.route("**/api/read-paystub", (r) => r.fulfill({ json: { ok: true, demo: false, data: { readable: true, period_start: "03-01", period_end: "03-14",
    rate: 10, hours: 20, ot_hours: null, gross: 200, net: null, employer: null, deductions: [], unsure: ["period_start", "period_end"] } } }));
  await page.goto("/paystub");
  await page.locator('input[type="file"]:not([capture])').first().setInputFiles({ name: "made-up.jpg", mimeType: "image/jpeg", buffer: Buffer.from("made-up image bytes") });
  await expect(page.getByText("I read March 14. Add the year above.")).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await page.locator('main button[type="submit"]').click();
  await expect(page.locator("main form").getByRole("alert")).toHaveText(en.camera.yearFirst);
  await page.getByLabel(en.camera.yearLabel).fill("2027");
  await expect(page.locator("#pf-period_start")).toHaveValue("2027-03-01");
  await expect(page.locator("#pf-period_end")).toHaveValue("2027-03-14");
  await page.locator('main button[type="submit"]').click();
  await expect(page.locator("#pf-period_start")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain("2027-03-14");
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

test("/story is one tap from the home page, the footer and the desktop menu, in both languages", async ({ page, viewport }) => {
  for (const [home, story, menu, words] of [["/", "/story", "What happened?", "Tell me what happened"], ["/es", "/es/story", "¿Qué pasó?", "Cuéntame qué pasó"]] as const) {
    await page.goto(home);
    await expect(page.locator("#main").getByRole("link", { name: words, exact: true })).toHaveAttribute("href", story);
    await expect(page.locator("footer.site").getByRole("link", { name: words })).toHaveAttribute("href", story);
    const top = page.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: menu });
    if (viewport!.width >= 1024) await expect(top).toHaveAttribute("href", story);
    else await expect(top).toBeHidden();
  }
});

test("sample story: one tap, no profile, no network call, nothing saved", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/")) calls.push(r.url()); });
  await page.goto("/more");
  await page.locator("#main").getByRole("link", { name: "Tell me what happened" }).click();
  await expect(page).toHaveURL(/\/story$/);
  await page.getByRole("button", { name: "See a sample story" }).click();
  await expect(page.getByText("SAMPLE — made-up teen")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What the rules say" })).toBeVisible();
  await expect(page.getByText("May break a rule").first()).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  // No AI ran on the sample, so the page must not credit one with these picks.
  await expect(page.getByText("The AI thought these rules might matter")).toHaveCount(0);
  expect(calls).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("fjg.profile"))).toBeNull();
  await page.getByRole("button", { name: "Write my own story" }).click();
  await expect(page.getByText("First tell me your age and state.")).toBeVisible();
});

test("story: 'too many requests' says to wait", async ({ page }) => {
  await loadMaya(page);
  await page.route("**/api/read-story", (r) => r.fulfill({ status: 429, json: { ok: false, error: "rate_limited" } }));
  await page.goto("/story");
  await page.getByLabel("What happened at work?").fill("I closed on Friday at 11.");
  await page.getByRole("button", { name: "Read my story" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Wait a minute");
});

test("a wrong address gets a friendly 404 in its own language", async ({ page }) => {
  for (const [path, lang, words] of [["/nope", "en", "I can't find that page."], ["/es/nope/otra", "es", "No encuentro esa página."]] as const) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(words);
    expect(await seriousViolations(page)).toEqual([]);
  }
  expect((await page.request.get("/favicon.ico")).status()).toBe(200);
});

test("/start has a main heading on every step", async ({ page }) => {
  await page.goto("/start");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How old are you?");
});

test("the page does not jump while it loads (CLS under 0.1)", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { cls: number };
    w.cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.cls += e.value; })
      .observe({ type: "layout-shift", buffered: true });
  });
  for (const path of ["/shifts", "/paystub", "/story", "/start", "/act", "/near-me"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls), path).toBeLessThan(0.1);
  }
});

for (const [path, why] of [["/about", en.about.why], ["/es/about", es.about.why]] as const) {
  test(`${path} says why I built this and links the number to the Labor Department chart`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText(why, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "5,272", exact: true })).toHaveAttribute("href", "https://www.dol.gov/agencies/whd/data/charts/child-labor");
  });
}

test("home: the 'what else' list links to the real pages, nothing overflows sideways, and the page passes axe after scrolling", async ({ page }) => {
  for (const [path, paths] of [["/", ["/shifts", "/paystub", "/story", "/act", "/near-me", "/es"]], ["/es", ["/es/shifts", "/es/paystub", "/es/story", "/es/act", "/es/near-me", "/"]]] as const) {
    await page.goto(path);
    const links = page.locator(".fx-more-list").getByRole("link");
    expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute("href")))).toEqual(paths);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 600) { await page.mouse.wheel(0, 600); await page.waitForTimeout(40); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(await seriousViolations(page)).toEqual([]);
  }
});

test("home: a real click on the middle of 'Try Maya's sample week' works, nothing sits on top of it (job 648)", async ({ page }) => {
  await page.goto("/");
  const cta = page.locator(".fx-hero").getByRole("button", { name: en.home.tryMaya });
  const box = (await cta.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/shifts$/);
  await expect(page.getByText(/may break a rule ·/)).toBeVisible();
});

test("about: the privacy lines link the AI company's policy, in both languages (job 648)", async ({ page }) => {
  for (const [path, line] of [["/", "I don't save your photos."], ["/es", "No guardo tus fotos."]] as const) {
    await page.goto(path);
    await page.locator(".fx-close a[href$='/about#privacy']").click();
    const privacy = page.locator("#privacy");
    await expect(privacy).toBeInViewport();
    await expect(privacy).toContainText(line);
    await expect(privacy.getByRole("link")).toHaveAttribute("href", /^https:\/\/privacy\.claude\.com\//);
  }
});

for (const [path, tryMaya] of [["/", en.home.tryMaya], ["/es", es.home.tryMaya]] as const) {
  test(`${path} keyboard: every link below the first screen is fully on screen when it gets focus, and all three steps are readable`, async ({ page }) => {
    await page.goto(path);
    const steps = page.locator(".fx-how .fx-step-h");
    await expect(steps).toHaveCount(3);
    for (const step of await steps.all()) await expect(step).toBeVisible();
    const last = page.locator(".fx-close a").last();
    await page.locator(".fx-hero").getByRole("button", { name: tryMaya }).focus();
    let seen = 0;
    for (let i = 0; i < 40 && !(await last.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
      if (!(await page.evaluate(() => !!document.activeElement?.closest(".fx-more-list, .fx-close")))) continue;
      seen++;
      await expect.poll(() => clearOfBars(page), { timeout: 8000 }).toBe("");
    }
    await expect(last).toBeFocused();
    expect(seen).toBe(await page.locator(".fx-more-list a, .fx-close a").count());
  });
}

for (const lang of ["en", "es"] as const) {
  test(`keyboard, /shifts in ${lang}: the buttons that stick to the bottom never cover what has focus`, async ({ page }) => {
    await loadMaya(page, lang);
    await expect(page.locator(".sticky-cta")).toBeVisible();
    await page.locator("main h1").evaluate((h) => { h.tabIndex = -1; h.focus(); });
    let seen = 0;
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate(() => !!document.activeElement?.closest(".sticky-cta"))) break;
      seen++;
      await expect.poll(() => clearOfBars(page), { timeout: 4000 }).toBe("");
    }
    expect(seen).toBeGreaterThan(10);
  });
}

test("the wheel scrolls a long text box, not the page behind it, and the next page opens at its top", async ({ page }) => {
  await loadMaya(page);
  await page.goto("/story");
  const box = page.getByLabel("What happened at work?");
  await box.fill(Array.from({ length: 60 }, (_, i) => `Line ${i + 1}`).join("\n"));
  await box.scrollIntoViewIfNeeded();
  await box.evaluate((el) => { el.scrollTop = 0; });
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => window.scrollY);
  await box.hover();
  await page.mouse.wheel(0, 200);
  await expect.poll(() => box.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);

  await page.goto("/");
  await page.waitForTimeout(800);
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 900);
  await page.locator('a[href="/story"]').first().evaluate((a: HTMLAnchorElement) => a.click());
  await expect(page).toHaveURL(/\/story$/);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("home: Maya's time card holds its rows at every width, in both languages", async ({ page }) => {
  const widths = page.viewportSize()!.width < 768 ? [320, 375, 430, 640] : [768, 820, 1023, 1024, 1180, 1440, 1920];
  for (const path of ["/", "/es"]) {
    await page.goto(path);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const over = await page.locator(".fx-hero .tc").evaluate((card) => {
        const edge = card.getBoundingClientRect().right;
        return Math.max(...[...card.querySelectorAll("*")].map((el) => el.getBoundingClientRect().right)) - edge;
      });
      expect(over, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      // and the card itself keeps the same space on its right as the button column has on its left
      const [left, right] = await page.evaluate(() => [document.querySelector(".fx-copy")!.getBoundingClientRect().left, innerWidth - document.querySelector(".fx-hero .tc")!.getBoundingClientRect().right]);
      expect(Math.abs(left - right), `${path} side space at ${width}px`).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test("home keeps still: no canvas or video, nothing animates, sticks or blurs, with and without reduced motion", async ({ page }) => {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await expect(page.locator(".fx-claim")).toBeVisible();
    await expect(page.locator("canvas, video")).toHaveCount(0);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 600) {
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(40);
      // looping or slow animations only: a plain fade under 0.2 s (a button on hover) is fine
      const moving = await page.evaluate(() => document.getAnimations()
        .filter((a) => Number(a.effect?.getComputedTiming().endTime) > 200)
        .map((a) => (a.effect as KeyframeEffect).target?.className));
      expect(moving).toEqual([]);
    }
    const effects = await page.evaluate(() => [...document.querySelectorAll("*")].flatMap((el) => ["", "::before", "::after"].flatMap((pseudo) => {
      const c = getComputedStyle(el, pseudo || undefined), name = `${el.tagName}.${el.getAttribute("class") ?? ""}${pseudo}`;
      const stuck = c.position === "sticky" && !!el.closest("main");
      return (c.backdropFilter && c.backdropFilter !== "none") || c.filter.includes("blur") || stuck ? [name] : [];
    })));
    expect(effects).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
  }
});

test("home with reduced motion: the claim, the result and all three steps are shown at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".fx-claim")).toBeVisible();
  await expect(page.locator(".fx-hero").getByText("May break a rule").first()).toBeVisible();
  for (const step of await page.locator(".fx-how .fx-step-h").all()) await expect(step).toBeVisible();
});

test("home, first screen: no animation code and no rule book in the first scripts, and the sample button works", async ({ page, request }) => {
  for (const path of ["/", "/es"]) {
    const html = await (await request.get(path)).text();
    const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
    expect(scripts.length).toBeGreaterThan(3);
    for (const src of scripts) {
      const code = await (await request.get(src)).text();
      for (const lib of ["ScrollTrigger", "WebGLRenderer", "lenis"]) expect(code.includes(lib), `${src} has ${lib} in it`).toBe(false);
      expect(code.includes("source_id"), `${src} has the rule book in it`).toBe(false);
    }
  }
  await page.goto("/");
  await page.getByRole("button", { name: "Try Maya's sample week" }).first().click();
  await expect(page).toHaveURL(/\/shifts/);
  await expect(page.getByText(/may break/i).first()).toBeVisible();
});

for (const [path, copy] of [["/", en], ["/es", es]] as const) {
  test(`${path} first screen: headline, one sentence, both buttons and Maya's result show without scrolling, and the sample gives a result in 10 s`, async ({ page }) => {
    await page.goto(path);
    const hero = page.locator(".fx-hero");
    const sample = hero.getByRole("button", { name: copy.home.tryMaya });
    // phones show the top of the time card: the week's total and what it means; wide screens show the whole card
    const result = page.viewportSize()!.width < 768 ? hero.locator(".tc-total") : hero.locator(".tc");
    await expect(result).toContainText(copy.verdict.may_break);
    const parts = [hero.locator(".fx-claim"), hero.getByText(copy.home.sub), hero.getByRole("link", { name: copy.home.ctaShifts }), sample, result];
    // 375x667 is a small iPhone, 1366x650 a small laptop's window once the browser's own bars are taken off, 1180x820 a tablet on its side
    const sizes = page.viewportSize()!.width < 768 ? [page.viewportSize()!, { width: 375, height: 667 }] : [page.viewportSize()!, { width: 1366, height: 650 }, { width: 1180, height: 820 }];
    for (const size of sizes) {
      await page.setViewportSize(size);
      for (const part of parts) {
        await expect(part).toBeVisible();
        // the whole thing is on screen, above the phone tab bar (polled: the size may still be settling)
        await expect.poll(() => part.evaluate((el) => {
          const r = el.getBoundingClientRect(), tabs = document.querySelector(".tabs")?.getBoundingClientRect();
          return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= (tabs?.height ? tabs.top : innerHeight);
        }), { message: `${part} is fully on the first screen at ${size.width}x${size.height}` }).toBe(true);
      }
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const tapped = Date.now();
    await sample.click();
    await expect(page.getByRole("heading", { name: copy.shifts.mayaTitle })).toBeVisible();
    await expect(page.getByText(copy.verdict.may_break).first()).toBeVisible();
    expect(Date.now() - tapped).toBeLessThan(10_000);
  });
}

test("the first-screen sample asks before it replaces shifts the person saved", async ({ page }) => {
  await page.goto("/");
  const mine = JSON.stringify([{ id: "mine", date: "2027-01-12", start: "16:00", end: "18:00", break_min: 0 }]);
  await page.evaluate((s) => localStorage.setItem("fjg.shifts", s), mine);
  const sample = page.locator(".fx-hero").getByRole("button", { name: en.home.tryMaya });
  const asked: string[] = [];
  page.once("dialog", (d) => { asked.push(d.message()); return d.dismiss(); });
  await sample.click();
  await expect.poll(() => asked).toEqual([en.home.sampleReplaces]);
  expect(await page.evaluate(() => localStorage.getItem("fjg.shifts"))).toBe(mine);
  await expect(page).toHaveURL(/\/$/);
  page.once("dialog", (d) => d.accept());
  await sample.click();
  await expect(page.getByRole("heading", { name: en.shifts.mayaTitle })).toBeVisible();
});

test("a shift of your own on top of Maya's week is not erased by the first-screen sample without asking", async ({ page }) => {
  await loadMaya(page);
  await expect(page.getByRole("heading", { name: en.shifts.mayaTitle })).toBeVisible();
  const mixed = await page.evaluate(() => {
    const list = [...JSON.parse(localStorage.getItem("fjg.shifts")!), { id: "mine", date: "2027-01-16", start: "10:00", end: "12:00", break_min: 0 }];
    localStorage.setItem("fjg.shifts", JSON.stringify(list));
    return localStorage.getItem("fjg.shifts");
  });
  await page.goto("/");
  const asked: string[] = [];
  page.once("dialog", (d) => { asked.push(d.message()); return d.dismiss(); });
  await page.locator(".fx-hero").getByRole("button", { name: en.home.tryMaya }).click();
  await expect.poll(() => asked).toEqual([en.home.sampleReplaces]);
  expect(await page.evaluate(() => localStorage.getItem("fjg.shifts"))).toBe(mixed);
});

test("method: the state picker shows one state's rules, and every place again", async ({ page }) => {
  await page.goto("/method");
  const rows = page.locator(".tbl-rules tbody tr:visible");
  const all = await rows.count();
  await page.getByLabel("Show rules for").selectOption("OR");
  const oregon = await rows.count();
  expect(oregon).toBeGreaterThan(0);
  expect(oregon).toBeLessThan(all);
  await expect(page.locator('.tbl-rules tr[data-where="OR"]:visible')).toHaveCount(oregon);
  expect(await seriousViolations(page)).toEqual([]);
  await page.getByLabel("Show rules for").selectOption("");
  await expect(rows).toHaveCount(all);
});

for (const [state, answer] of [["MS", "Can't tell"], ["OR", "Looks OK"]] as const) {
  test(`${state} at 16-17: a short after-school shift says "${answer}"`, async ({ page }) => {
    await page.goto("/start");
    await page.getByRole("button", { name: "16–17" }).click();
    await page.getByLabel("State", { exact: true }).selectOption(state);
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Yes, school weeks" }).click();
    await page.evaluate(() => localStorage.setItem("fjg.shifts", JSON.stringify([{ id: "a", date: "2027-01-12", start: "16:00", end: "18:00", break_min: 0, tasks: [] }])));
    await page.goto("/shifts");
    await expect(page.getByText(answer).first()).toBeVisible();
    await expect(page.getByText("Mississippi's law site wouldn't open for me")).toHaveCount(state === "MS" ? 1 : 0);
    expect(await seriousViolations(page)).toEqual([]);
  });
}
