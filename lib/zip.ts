export type ZipProblem = "digits" | "short" | null;

/** What to tell someone who is typing a ZIP: letters or symbols, or fewer than 5 numbers. Empty and complete ZIPs have no problem. */
export function zipProblem(raw: string): ZipProblem {
  const text = raw.trim();
  if (text === "") return null;
  if (/^\d{5}-\d{4}$/.test(text)) return null;
  if (/[^\d]/.test(text)) return "digits";
  return text.length < 5 ? "short" : null;
}

/** Keep only the numbers, at most 5. */
export const cleanZip = (raw: string): string => raw.replace(/\D/g, "").slice(0, 5);
