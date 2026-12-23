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
   * job duties. The page itself isn't changed. Only the part from the first applicant field (name, email, phone, resume) down is left
   * out, and only when two or more of those fields are there. If that part has a job heading or names risky work, it all stays in.
   */
  const withoutForm = (el: HTMLElement): string => {
    const full = el.innerText;
    let left = full;
    const field = /^\W*((first|last|full|legal|preferred|middle|your)?\s*name|(your )?e-?mail( address)?|(mobile |cell )?phone( number)?|r[eé]sum[eé](\s*\/\s*cv)?|cv|nombre|apellidos?|correo( electr[oó]nico)?|tel[eé]fono)\s*(\*|:|\(required\)|\(optional\)|required)*(\s+(attach|upload|dropbox|google drive|enter manually)\b.*)?\s*$/i;
    const heading = /\b((job|position|role) (summary|overview|description|details|functions|purpose)|summary|overview|responsibilit(y|ies)|dut(y|ies)|functions|tasks|(your|the|this) (role|job|position)|what you|what to expect|you.{1,3}ll|you will|qualifications|requirements|schedule|day[- ]to[- ]day)\b/i;
    // A line that names risky work and isn't a question means duties are down there too.
    const duty = /\b(slicers?|grinders?|chippers?|trench(es|ing)?|drive (the|a|our|company)|balers?|compactors?|forklifts?|ladders?|roof\w*|scaffold\w*|grills?|fryers?|ovens?|mixers?|saws?|mow\w*|demolition|cranes?|hoists?|chemicals?|deliver(y|ies|ing)?|driving|cook\w*|bak(e|ing)|operat(e|ing)|unload\w*)\b/i;
    const forms = el.querySelectorAll<HTMLElement>("form, #application, [id*='application-form'], [id*='application_form'], [class*='application-form']");
    for (const form of Array.from(forms)) {
      if (!form.getClientRects().length || !form.querySelector("input, textarea, select")) continue;
      const lines = form.innerText.trim().split("\n");
      const first = lines.findIndex((line) => field.test(line));
      if (first < 0 || lines.filter((line) => field.test(line)).length < 2) continue;
      const cut = lines.slice(first);
      if (cut.some((line) => line.length < 60 && !/\*\s*$|\b(did|do|are|have|were|can) you\b.*\?/i.test(line) && heading.test(line))) continue;
      if (cut.some((line) => !/[?*]/.test(line) && duty.test(line))) continue;
      left = left.replace(cut.join("\n"), () => "\n");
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
