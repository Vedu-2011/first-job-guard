import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function seriousViolations(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}

// What the extension sends for the saved hazard listing (16-17, Texas): tasks + times, never the listing text.
const HAZARD = "a=16-17&s=TX&sc=1&t=food_slicer%2Cbaler_compactor&r=900-1260-any&w=25&m=16&j=Deli+Clerk";

test.describe("extension pages (job 070)", () => {
  for (const path of ["/extension", "/es/extension", `/extension/draft?${HAZARD}`, `/es/extension/draft?${HAZARD}`, "/extension/draft"]) {
    test(`axe 0 serious/critical ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });
  }

  test("install page: zip downloads, 2 screenshots load, footer links here", async ({ page, request }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Chrome extension" }).click();
    await expect(page).toHaveURL(/\/extension$/);
    const zip = page.getByRole("link", { name: "Download the extension (.zip)" });
    const res = await request.get((await zip.getAttribute("href"))!);
    expect(res.status()).toBe(200);
    expect((await res.body()).subarray(0, 2).toString()).toBe("PK");
    const imgs = page.locator("main figure img");
    await expect(imgs).toHaveCount(2);
    for (const img of await imgs.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
  });

  test("draft page: rechecks the facts and drafts polite questions", async ({ page }) => {
    await page.goto(`/extension/draft?${HAZARD}`);
    await expect(page.getByText("May break a rule").first()).toBeVisible();
    const draft = page.getByLabel("Your message");
    await expect(draft).toHaveValue(/Deli Clerk/);
    await expect(draft).toHaveValue(/slicer/i);
    await expect(page.locator("aside a.src-chip").first()).toHaveAttribute("href", /^https:\/\//);
  });

  test("draft page in Spanish, and a broken link shows a friendly message", async ({ page }) => {
    await page.goto(`/es/extension/draft?${HAZARD}`);
    await expect(page.getByLabel("Tu mensaje")).toHaveValue(/Hola/);
    await page.goto("/extension/draft?a=bogus");
    await expect(page.getByRole("heading", { name: "This link doesn't have a listing check in it." })).toBeVisible();
  });
});
