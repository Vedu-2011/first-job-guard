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
  /**
   * The element's text without the apply form: its buttons and questions ("Attach, Google Drive", "Do you have a license?") are not
   * job duties. The page itself isn't changed. A form that holds the listing (some sites wrap the whole page in one) stays in.
   */
  const withoutForm = (el: HTMLElement): string => {
    const full = el.innerText;
    let left = full;
    const forms = el.querySelectorAll<HTMLElement>("form, #application, [id*='application-form'], [id*='application_form'], [class*='application-form']");
    for (const form of Array.from(forms)) {
      if (!form.getClientRects().length || !form.querySelector("input, textarea, select") || form.querySelector("h1")) continue;
      const words = form.innerText.trim();
      const holdsListing = words.split("\n").some((line) => line.length < 60
        && /^\W*(job description|description|about (the|this) (job|role|position)|(key |job |your )?(responsibilities|duties)|what you.{1,3}ll do|requirements|qualifications|schedule)\b/i.test(line.trim()));
      if (words.length < 40 || holdsListing) continue;
      left = left.replace(words, () => "\n");
    }
    return left.trim().length > 80 ? left : full;
  };
  let body = "";
  for (const s of spots) {
    const el = document.querySelector<HTMLElement>(s);
    if (el && el.innerText.trim().length > 80) { body = withoutForm(el); break; }
  }
  if (!body && document.body) body = withoutForm(document.body);
  const h1 = document.querySelector<HTMLElement>("h1")?.innerText.trim() ?? "";
  const title = (h1 || document.title || "").slice(0, 120);
  const text = selected.length > 80 ? selected : `${title}\n${document.title}\n${body}`;
  return { title, text: text.slice(0, 20000), host: location.hostname };
}
