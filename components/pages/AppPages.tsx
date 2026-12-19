import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getRules } from "@/lib/rules";
import type { Lang } from "@/lib/i18n";
import { PageBody } from "./simple";
import { StartFlow } from "./StartFlow";
import { ShiftsView } from "./ShiftsView";
import { SnapFlow } from "./SnapFlow";
import { PaystubView } from "./PaystubView";
import { ActView } from "./ActView";
import { NearMe } from "./NearMe";

interface PageProps { lang: Lang }

export function StartPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/start"><StartFlow lang={lang} /></PageBody>;
}
export function ShiftsPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/shifts" wide><ShiftsView lang={lang} rules={getRules().rules} /></PageBody>;
}
export function CheckPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/shifts/check"><SnapFlow lang={lang} /></PageBody>;
}
export function PaystubPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/paystub" wide><PaystubView lang={lang} rules={getRules().rules} /></PageBody>;
}
export function ActPage({ lang }: PageProps) {
  return <PageBody lang={lang} path="/act" wide><ActView lang={lang} rules={getRules().rules} /></PageBody>;
}

function readData<T>(name: string): T {
  return JSON.parse(readFileSync(join(process.cwd(), "public/data", name), "utf8")) as T;
}
export function NearMePage({ lang }: PageProps) {
  const states = readData<{ state: string; cases: number; minors: number; latest_fy: number }[]>("states.json");
  const industries = readData<{ industry: string; cases: number; minors: number }[]>("industries.json");
  return <PageBody lang={lang} path="/near-me" wide><NearMe lang={lang} states={states} industries={industries} /></PageBody>;
}
