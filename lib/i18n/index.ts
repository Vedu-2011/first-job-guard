import type { Lang } from "@/lib/rules/format";
import { en } from "./en";
import { es } from "./es";

export type { Lang };
export type Dict = typeof en;
export const dicts: Record<Lang, Dict> = { en, es };
export const t = (lang: Lang): Dict => dicts[lang];

/** Path for a page in a language: href("es", "/shifts") → "/es/shifts". */
export function href(lang: Lang, path: string): string {
  if (lang === "en") return path;
  return path === "/" ? "/es" : `/es${path}`;
}

/** The same page in the other language. */
export function otherLangPath(lang: Lang, pathname: string): string {
  if (lang === "es") return pathname.replace(/^\/es(?=\/|$)/, "") || "/";
  return pathname === "/" ? "/es" : `/es${pathname}`;
}
