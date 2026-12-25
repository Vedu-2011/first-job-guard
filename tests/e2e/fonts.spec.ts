import { expect, test, type Page } from "@playwright/test";
import { en } from "../../lib/i18n/en";

// The site ships its Latin font files only, so the list of fonts a page asks for is the same whatever somebody types.
const LETTERS = ["Plain words", "Καλημέρα κόσμε", "Привет Ґанок ѣ", "Đường Nguyễn Huệ", "Łódź, żółć, šťastný"];
const BOXES = "input:not([type]), input[type=text], input[type=search], input[type=tel], textarea";
const toCity = (page: Page) => page.locator("button.choice").first().click();
/** The message box on /act shows once a week with a broken rule is in. */
const toMessage = async (page: Page) => {
  await page.getByRole("button", { name: "Try a sample week" }).first().click();
  await page.goto("/act");
  await expect(page.locator("#draft")).toBeVisible();
};
/** The story box shows once the page knows who is working. */
const withSample = (path: string) => async (page: Page) => {
  await page.goto("/shifts");
  await page.getByRole("button", { name: "Try a sample week" }).first().click();
  await page.goto(path);
  await expect(page.locator("#story")).toBeVisible();
};
const PAGES: { path: string; open?: (page: Page) => Promise<void>; after?: (page: Page) => Promise<void> }[] = [
  { path: "/start", open: toCity },
  { path: "/paystub", open: (page) => page.getByRole("button", { name: en.camera.type }).click() },
  { path: "/shifts", open: toMessage },
  { path: "/story", open: withSample("/story") },
  { path: "/es/story", open: withSample("/es/story") },
  { path: "/near-me" },
];

test.use({ serviceWorkers: "block" });
for (const { path, open, after } of PAGES)
  test(`typing in any alphabet on ${open === toMessage ? "/act" : path} asks for no new font`, async ({ page }) => {
    const fonts: string[] = [];
    page.on("request", (r) => { const name = new URL(r.url()).pathname; if (/\.(woff2?|ttf|otf)$/.test(name)) fonts.push(name); });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await open?.(page);
    const boxes = page.locator(BOXES).filter({ visible: true });
    await expect(boxes.first()).toBeEditable();
    await page.evaluate(() => document.fonts.ready);
    const before = [...new Set(fonts)].sort();
    expect(before.length).toBeGreaterThan(0);
    for (const text of LETTERS) {
      for (const box of await boxes.all()) if (await box.isEditable()) await box.fill(text);
      await after?.(page);
      // Two frames to draw the letters (that is when a browser asks for a font), then let any request finish.
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      await page.evaluate(() => document.fonts.ready);
    }
    await page.waitForLoadState("networkidle");
    expect([...new Set(fonts)].sort()).toEqual(before);
  });
