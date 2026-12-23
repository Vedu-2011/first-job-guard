import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Lang } from "@/lib/i18n";
import { PageBody } from "./simple";
import { StartFlow } from "./StartFlow";
import { ShiftsView } from "./ShiftsView";
import { SnapFlow } from "./SnapFlow";
import { PaystubView } from "./PaystubView";
import { ActView } from "./ActView";
import { NearMe } from "./NearMe";
import { StoryView } from "./StoryView";
import { ExtensionDraft } from "./ExtensionDraft";
import { Suspense, type ReactNode } from "react";

/** These pages fill in from the phone's own storage after they load. The frame is a screen tall before and after, so the
 *  footer starts below the fold and never jumps. */
function Steady({ children }: { children: ReactNode }) {
  return <div style={{ minHeight: "100svh" }}>{children}</div>;
}

interface PageProps { lang: Lang }

export function StartPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/start"><Steady><StartFlow lang={lang} /></Steady></PageBody>;
}
export function ShiftsPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/shifts" wide><Steady><ShiftsView lang={lang} /></Steady></PageBody>;
}
export function CheckPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/shifts/check"><Steady><SnapFlow lang={lang} /></Steady></PageBody>;
}
export function StoryPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/story"><Steady><StoryView lang={lang} /></Steady></PageBody>;
}
export function PaystubPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/paystub" wide><Steady><PaystubView lang={lang} /></Steady></PageBody>;
}
export function ActPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/act" wide><Steady><ActView lang={lang} /></Steady></PageBody>;
}

function readData<T>(name: string): T {
  return JSON.parse(readFileSync(join(process.cwd(), "public/data", name), "utf8")) as T;
}
export function NearMePage({ lang }: PageProps) {
  const { states, data_file_date } = readData<{ states: { state: string; cases: number; minors: number; latest_fy: number }[]; data_file_date: string }>("near-me/index.json");
  const industries = readData<{ industry: string; cases: number; minors: number }[]>("industries.json");
  return <PageBody lang={lang} path="/near-me" wide><NearMe lang={lang} states={states} industries={industries} dataDate={data_file_date} /></PageBody>;
}

export function ExtensionDraftPage({ lang }: PageProps) {
  return (
    <PageBody lang={lang} path="/extension/draft" wide>
      <Steady><Suspense fallback={<div className="skeleton" aria-hidden="true" style={{ height: 200 }} />}>
        <ExtensionDraft lang={lang} />
      </Suspense></Steady>
    </PageBody>
  );
}
