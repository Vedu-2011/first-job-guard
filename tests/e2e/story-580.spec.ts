// Job 580: the story page for a 13-year-old with no hours, an allowed job, and hours with no day. The AI answer is faked: no key, no cost.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";

const SHIFT = { weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null };
const READ = { readable: true, age: null, school_in_session: null, shifts: [], week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [] };

async function tell(page: Page, lang: "en" | "es", age_band: string, story: string, read: object) {
  const d = lang === "en" ? en : es;
  await page.addInitScript((p) => localStorage.setItem("fjg.profile", JSON.stringify(p)), { age_band, state: "TX", school_in_session: true });
  await page.route("**/api/read-story", (r) => r.fulfill({ json: { ok: true, demo: false, data: { ...READ, ...read } } }));
  await page.goto(lang === "en" ? "/story" : "/es/story");
  await page.getByLabel(d.story.label).fill(story);
  await page.getByRole("button", { name: d.story.read, exact: true }).click();
  await expect(page.getByRole("heading", { name: d.story.understood })).toBeVisible();
}
async function clean(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

for (const [lang, d, rink, sit] of [["en", en, "I'm 13 and I work at a rink", "I'm 13 and I babysit for my neighbors"], ["es", es, "Tengo 13 años y trabajo en una pista de patinaje", "Tengo 13 años y cuido niños"]] as const) {
  test(`13, a rink, no hours: the age rule and a question about hours (${lang})`, async ({ page }, info) => {
    await tell(page, lang, "under-14", rink, { age: 13, other_tasks: ["work at a rink"] });
    await expect(page.getByText(d.story.onlyAge)).toBeVisible();
    await clean(page);
    await page.getByRole("button", { name: d.story.confirm }).click();
    await expect(page.locator("main .chip-may_break")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: d.story.askHoursTitle })).toBeVisible();
    await clean(page);
    await page.screenshot({ path: `test-results/580-rink-${lang}-${info.project.name}.png`, fullPage: true });
  });
  test(`13, babysitting: not flagged, and not called OK (${lang})`, async ({ page }, info) => {
    await tell(page, lang, "under-14", sit, { age: 13, other_tasks: ["babysitting"] });
    await page.getByRole("button", { name: d.story.confirm }).click();
    await expect(page.getByRole("heading", { name: d.story.allowedYoungTitle })).toBeVisible();
    await expect(page.locator("main .chip-may_break")).toHaveCount(0);
    await expect(page.getByText(d.story.noneFound)).toHaveCount(0);
    await clean(page);
    await page.screenshot({ path: `test-results/580-sit-${lang}-${info.project.name}.png`, fullPage: true });
  });
  test(`15, hours with no day: 9 is flagged with both limits, 5 asks about the day (${lang})`, async ({ page }, info) => {
    await tell(page, lang, "14-15", "I worked 9 hours", { shifts: [{ ...SHIFT, hours: 9 }] });
    await page.getByRole("button", { name: d.story.confirm }).click();
    await expect(page.getByText(lang === "en" ? "The limit is 3 on a school day and 8 on other days." : "El límite es 3 en un día de clases y 8 en otros días.")).toBeVisible();
    await clean(page);
    await page.screenshot({ path: `test-results/580-nine-${lang}-${info.project.name}.png`, fullPage: true });
    await page.getByRole("button", { name: d.story.again }).click();
    await page.unroute("**/api/read-story");
    await tell(page, lang, "14-15", "I worked 5 hours", { shifts: [{ ...SHIFT, hours: 5 }] });
    await page.getByRole("button", { name: d.story.confirm }).click();
    await expect(page.getByText(lang === "en" ? "Was it a school day?" : "¿Fue un día de clases?")).toBeVisible();
    await expect(page.locator("main .chip-may_break")).toHaveCount(0);
    await clean(page);
  });
  test(`15, 5 AM to 11 PM: a note about the times, never "nothing breaks a rule" (${lang})`, async ({ page }, info) => {
    await tell(page, lang, "14-15", "I worked 5 AM to 11 PM on Monday", { shifts: [{ ...SHIFT, weekday: "mon", start: "05:00", end: "23:00" }] });
    await page.getByRole("button", { name: d.story.confirm }).click();
    await expect(page.locator("main .chip-cant_tell")).toHaveCount(1);
    await expect(page.getByText(lang === "en" ? "That shift would be more than 16 hours long. I did not count it." : "Ese turno duraría más de 16 horas. No lo conté.")).toBeVisible();
    await expect(page.getByText(d.story.noneFound)).toHaveCount(0);
    await clean(page);
    await page.screenshot({ path: `test-results/580-odd-${lang}-${info.project.name}.png`, fullPage: true });
  });
}
