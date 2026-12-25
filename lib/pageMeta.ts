import type { Metadata } from "next";
import { t, type Lang } from "@/lib/i18n";
import { PRIVACY_COPY } from "@/components/pages/privacyCopy";
import { DRAFT_COPY, EXT_COPY } from "@/components/pages/extensionCopy";

/** The one public address of the site. Link previews (og:image, twitter:image) must never point at localhost. */
export const SITE_URL = "https://first-job-guard.vercel.app";
export const OG_IMAGE = "/icons/og.png";

export type PageKey = "start" | "shifts" | "check" | "paystub" | "act" | "near-me" | "method" | "research" | "about" | "more" | "story" | "extension" | "extension-draft" | "privacy";

/** The text shown in the browser tab for each page (the layout adds " · First Job Guard"). */
export function pageTitle(lang: Lang, key: PageKey): string {
  const d = t(lang);
  const titles: Record<PageKey, string> = {
    start: d.nav.start,
    shifts: d.shifts.title,
    check: d.shifts.snap,
    paystub: d.paystub.title,
    act: d.act.title,
    "near-me": d.near.title,
    method: d.method.title,
    research: d.research.title,
    about: d.about.title,
    more: d.nav.more,
    story: d.story.title,
    extension: EXT_COPY[lang].title,
    "extension-draft": DRAFT_COPY[lang].title,
    privacy: PRIVACY_COPY[lang].title,
  };
  return titles[key];
}

const ROUTE: Record<PageKey, string> = {
  start: "/start", shifts: "/shifts", check: "/shifts/check", paystub: "/paystub", act: "/act", "near-me": "/near-me",
  method: "/method", research: "/research", about: "/about", more: "/more", story: "/story",
  extension: "/extension", "extension-draft": "/extension/draft", privacy: "/privacy",
};

/** One page's own address in both languages, for search engines and link previews. `path` is "" for the home page. */
export const pageAddress = (lang: Lang, path: string): Metadata => {
  const en = path || "/", es = `/es${path}`, own = lang === "en" ? en : es;
  return {
    alternates: { canonical: own, languages: { en, es } },
    openGraph: { images: [OG_IMAGE], type: "website", siteName: "First Job Guard", locale: lang === "en" ? "en_US" : "es_US", url: own },
  };
};

/** Tab title plus the English and Spanish address of this same page. */
export const pageMeta = (lang: Lang, key: PageKey): Metadata => ({ title: pageTitle(lang, key), ...pageAddress(lang, ROUTE[key]) });
