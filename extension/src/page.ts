/**
 * Runs INSIDE the job page (chrome.scripting.executeScript) only when the person clicks "Check this listing".
 * Must stay self-contained: no imports, no outside variables. Returns the listing's title and text; nothing is stored or sent.
 */
export function readPage(): { title: string; text: string; host: string } {
  const selected = window.getSelection()?.toString().trim() ?? "";
  const spots = [
    "#jobDescriptionText", "[data-testid='jobsearch-JobComponent']", "[data-testid*='jobDescription']", ".job-description",
    "[class*='job-description']", "[class*='jobDescription']", "[class*='JobDescription']", "[itemprop='description']",
    "article", "main", "[role='main']",
  ];
  let body = "";
  for (const s of spots) {
    const el = document.querySelector<HTMLElement>(s);
    if (el && el.innerText.trim().length > 80) { body = el.innerText; break; }
  }
  if (!body) body = document.body?.innerText ?? "";
  const h1 = document.querySelector<HTMLElement>("h1")?.innerText.trim() ?? "";
  const title = (h1 || document.title || "").slice(0, 120);
  const text = selected.length > 80 ? selected : `${title}\n${document.title}\n${body}`;
  return { title, text: text.slice(0, 20000), host: location.hostname };
}
