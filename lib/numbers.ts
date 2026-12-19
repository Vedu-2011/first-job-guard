import numbers from "@/public/data/numbers.json";

/** Headline numbers from jg3 (U.S. DOL WHD chart + enforcement case file, see docs/CREDITS.md). */
export const NUMBERS = numbers;
export const fmtInt = (n: number, lang: "en" | "es" = "en") => Math.round(n).toLocaleString(lang === "en" ? "en-US" : "es-US");
