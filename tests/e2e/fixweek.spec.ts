import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const WORDS = {
  en: { path: "/shifts", sample: "Try a sample week", fix: "Fix my week", done: "The shifts with an end time break no rule I check.", tuesday: "Tuesday ends at 6:00 PM, not 11:30 PM.", back: "Show my old times", message: "Message to your manager" },
  es: { path: "/es/shifts", sample: "Probar una semana de ejemplo", fix: "Arreglar mi semana", done: "Los turnos con hora de salida no rompen ninguna regla que reviso.", tuesday: "El martes termina a las 6:00 p. m., no a las 11:30 p. m.", back: "Ver mis horas de antes", message: "Mensaje para tu gerente" },
};
async function sample(page: Page, lang: "en" | "es") {
  await page.goto(WORDS[lang].path);
  await page.getByRole("button", { name: WORDS[lang].sample }).first().click();
}

for (const lang of ["en", "es"] as const) {
  test(`one tap fixes the sample week, says how, and writes the message (${lang})`, async ({ page }) => {
    const w = WORDS[lang];
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await sample(page, lang);
    await page.getByRole("button", { name: w.fix }).click();
    await expect(page.getByRole("heading", { name: w.done })).toBeVisible();
    await expect(page.getByText(w.tuesday)).toBeVisible();
    await expect(page.getByLabel(w.message)).toHaveValue(lang === "en" ? /Tue, Jan 12: 4:00 PM to 6:00 PM \(now 4:00 PM to 11:30 PM\)/ : /4:00 p\. m\. a 6:00 p\. m\. \(ahora 4:00 p\. m\. a 11:30 p\. m\.\)/);
    // The last bar is in view: on a phone the panel comes up by itself.
    await expect(page.locator("section[aria-labelledby^=fix] li").nth(4)).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("by keyboard, with the network off and less motion: the same answer", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await sample(page, "en");
  const fix = page.getByRole("button", { name: WORDS.en.fix });
  await expect(fix).toBeVisible();
  await context.setOffline(true);
  await fix.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: WORDS.en.done })).toBeVisible();
  const again = page.getByRole("button", { name: WORDS.en.back });
  await expect(again).toBeFocused();
  expect(await page.locator("section[aria-labelledby^=fix] li span[style*=clip-path]").last().evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Show the new times" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "These hours may break a rule." })).toBeVisible();
});

test("the message can be switched to Spanish without changing the page", async ({ page }) => {
  await sample(page, "en");
  await page.getByRole("button", { name: WORDS.en.fix }).click();
  await page.locator("section[aria-labelledby^=fix]").getByRole("button", { name: "Español" }).click();
  await expect(page.getByLabel(WORDS.en.message)).toHaveValue(/^¡Hola!/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
