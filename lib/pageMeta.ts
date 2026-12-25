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

/** Tab title plus the English and Spanish address of this same page (the layout's default points at the home page). */
export const pageMeta = (lang: Lang, key: PageKey): Metadata => ({
  title: pageTitle(lang, key),
  alternates: { canonical: lang === "en" ? ROUTE[key] : `/es${ROUTE[key]}`, languages: { en: ROUTE[key], es: `/es${ROUTE[key]}` } },
});
