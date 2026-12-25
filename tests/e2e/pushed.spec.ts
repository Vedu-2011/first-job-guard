// Job 670: "Someone's pushing me to work more". Runs at 375 and 1440 (the two Playwright projects).
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { PRESSURE_COPY, PRESSURE_SOURCES } from "@/components/pages/pressureCopy";

const LANGS = [["en", "", en], ["es", "/es", es]] as const;
const HAZARD = "a=16-17&s=TX&sc=1&t=food_slicer%2Cbaler_compactor&r=900-1260-any&w=25&m=16";

async function seriousViolations(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}

for (const [lang, base, d] of LANGS) {
  const c = PRESSURE_COPY[lang];
  const link = (page: Page) => page.locator("#main").getByRole("link", { name: c.title, exact: true });
  const tapToHelp = async (page: Page) => {
    await expect(link(page)).toHaveCount(1);
    await link(page).click();
    await expect(page).toHaveURL(new RegExp(`${base}/pushed$`));
    await expect(page.getByRole("heading", { level: 1, name: c.title })).toBeVisible();
  };

  test(`one tap from the first screen of home (${lang})`, async ({ page }) => {
    await page.goto(base || "/");
    const inView = () => link(page).evaluate((el) => {
      const r = el.getBoundingClientRect(), tabs = document.querySelector(".tabs")?.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= (tabs?.height ? tabs.top : innerHeight);
    });
    await expect.poll(inView).toBe(true);
    await tapToHelp(page);
  });

  test(`one tap from every result that may break a rule (${lang})`, async ({ page }) => {
    // a shift
    await page.goto(`${base}/shifts`);
    await expect(link(page)).toHaveCount(0); // nothing checked yet
    await page.getByRole("button", { name: d.shifts.trySample }).first().click();
    await expect(page.getByText(d.verdict.may_break).first()).toBeVisible();
    await tapToHelp(page);
    // the message page, with the same shifts
    await page.goto(`${base}/act`);
    await tapToHelp(page);
    // the sample story
    await page.goto(`${base}/story`);
    await page.getByRole("button", { name: d.story.sampleTry }).click();
    await tapToHelp(page);
    // a job listing sent over by the Chrome extension
    await page.goto(`${base}/extension/draft#${HAZARD}`);
    await tapToHelp(page);
  });

  test(`one tap from a paystub that may break a rule (${lang})`, async ({ page }) => {
    await page.goto(`${base}/paystub`);
    await page.getByRole("button", { name: d.paystub.trySample }).click();
    await expect(page.getByText(d.verdict.may_break).first()).toBeVisible();
    await tapToHelp(page);
  });

  test(`help page: axe, no side-scroll, sources, phone number, texts to copy (${lang})`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`${base}/pushed`);
    expect(await seriousViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await expect(page.getByRole("link", { name: c.callButton })).toHaveAttribute("href", "tel:+18664879243");
    for (const [words, key] of c.punishSources) await expect(page.getByRole("link", { name: words })).toHaveAttribute("href", PRESSURE_SOURCES[key]);
    await page.getByRole("link", { name: c.fromHome }).click();
    await expect(page.getByRole("heading", { name: c.togetherTitle })).toBeInViewport();
    await expect(page.getByRole("link", { name: c.stateOffice })).toHaveAttribute("href", /dol\.gov/);
    for (const [i, s] of c.situations.entries()) {
      await page.getByRole("link", { name: s.pick, exact: true }).click();
      const heading = page.getByRole("heading", { name: s.title });
      await expect(heading).toBeInViewport();
      await page.waitForTimeout(600); // and it stays there (a second, smooth scroll once pushed it off the screen)
      await expect(heading).toBeInViewport();
      const card = page.getByRole("figure").nth(i);
      await card.getByRole("button", { name: c.copy }).click();
      await expect(card.getByRole("button", { name: c.copied })).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(s.script);
    }
  });

  test(`"Before your shift" shows only when the boss is family; "For parents" always shows (${lang})`, async ({ page }) => {
    await page.goto(`${base}/pushed`);
    const teen = page.getByRole("heading", { name: c.teenTitle });
    await expect(page.getByText(c.parent)).toBeVisible();
    await expect(page.getByText(c.research)).toContainText(d.disclaimer); // the credit sits next to the not-legal-advice line
    await expect(teen).toHaveCount(0);
    await page.getByRole("button", { name: c.yes, exact: true }).click();
    await expect(teen).toBeVisible();
    for (const line of c.teen) await expect(page.getByText(line)).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
    await page.getByRole("button", { name: c.no, exact: true }).click();
    await expect(teen).toHaveCount(0);
  });
}

test("the California line stays hidden, even for a teen in California, until the law page has been read", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("fjg.profile", JSON.stringify({ age_band: "16-17", state: "CA", school_in_session: true })));
  await page.goto("/pushed");
  await expect(page.getByRole("heading", { name: PRESSURE_COPY.en.togetherTitle })).toBeVisible();
  await expect(page.getByText(PRESSURE_COPY.en.caSheet)).toHaveCount(0);
});
