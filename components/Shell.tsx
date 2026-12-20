import Link from "next/link";
import type { ReactNode } from "react";
import { href, otherLangPath, t, type Lang } from "@/lib/i18n";
import { Calendar, Dots, Home, Mark, Pin, Receipt } from "./Icons";
import { ClientChrome } from "./ClientChrome";

export const REPO_URL = "https://github.com/Vedu-2011/first-job-guard";

type Tab = "home" | "shifts" | "paystub" | "near" | "more";
const TAB_OF: Record<string, Tab> = { "/": "home", "/shifts": "shifts", "/shifts/check": "shifts", "/paystub": "paystub", "/near-me": "near" };

/** Page frame: skip link, top bar, footer, phone tab bar. `path` is the English path of this page. */
export function Shell({ lang, path, children }: { lang: Lang; path: string; children: ReactNode }) {
  const d = t(lang);
  const cur = (p: string) => (path === p ? ("page" as const) : undefined);
  const tab = TAB_OF[path] ?? "more";
  const tabs: [Tab, string, string, ReactNode][] = [
    ["home", "/", d.nav.home, <Home key="i" />],
    ["shifts", "/shifts", d.nav.shifts, <Calendar key="i" />],
    ["paystub", "/paystub", d.nav.paystub, <Receipt key="i" />],
    ["near", "/near-me", d.nav.near, <Pin key="i" />],
    ["more", "/more", d.nav.more, <Dots key="i" />],
  ];
  return (
    <>
      <a className="skip" href="#main">{d.skip}</a>
      <header className="wrap top">
        <Link className="brand" href={href(lang, "/")} aria-label={d.app}>
          <Mark />
          <span>{d.app}</span>
        </Link>
        <nav className="nav" aria-label="Main">
          <Link href={href(lang, "/shifts")} aria-current={cur("/shifts")}>{d.nav.shifts}</Link>
          <Link href={href(lang, "/paystub")} aria-current={cur("/paystub")}>{d.nav.paystub}</Link>
          <Link href={href(lang, "/near-me")} aria-current={cur("/near-me")}>{d.nav.near}</Link>
          <Link href={href(lang, "/method")} aria-current={cur("/method")}>{d.nav.how}</Link>
          <Link href={href(lang, "/research")} aria-current={cur("/research")}>{d.nav.research}</Link>
          <Link href={href(lang, "/about")} aria-current={cur("/about")}>{d.nav.about}</Link>
        </nav>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <a className="pill" href={otherLangPath(lang, href(lang, path))} hrefLang={lang === "en" ? "es" : "en"} lang={lang === "en" ? "es" : "en"}>
            {d.langPill}
            <span className="sr-only"> — {d.langPillLabel}</span>
          </a>
          <Link className="btn btn-ink btn-sm top-cta" href={href(lang, "/paystub")}>{d.home.ctaPaystub}</Link>
        </div>
      </header>
      <ClientChrome lang={lang} />
      <main id="main" tabIndex={-1}>{children}</main>
      <footer className="site">
        <div className="wrap">
          <p>{d.disclaimer} {d.footer}</p>
          <nav aria-label="Footer">
            <Link href={href(lang, "/method")}>{d.nav.how}</Link>
            <Link href={href(lang, "/research")}>{d.nav.research}</Link>
            <Link href={href(lang, "/about")}>{d.nav.about}</Link>
            <Link href={href(lang, "/extension")}>{lang === "en" ? "Chrome extension" : "Extensión de Chrome"}</Link>
            <Link href={href(lang, "/about") + "#credits"}>{d.nav.credits}</Link>
            <a href={REPO_URL}>GitHub</a>
          </nav>
        </div>
      </footer>
      <nav className="tabs" aria-label="Tabs">
        {tabs.map(([k, p, label, icon]) => (
          <Link key={k} href={href(lang, p)} aria-current={tab === k ? "page" : undefined}>
            {icon}
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
