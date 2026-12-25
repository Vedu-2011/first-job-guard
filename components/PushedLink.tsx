import Link from "next/link";
import { href, type Lang } from "@/lib/i18n";
import { PRESSURE_COPY } from "./pages/pressureCopy";

/** One tap to the "Someone's pushing me to work more" page. Shown on home and wherever a result may break a rule. */
export function PushedLink({ lang, className = "btn btn-white" }: { lang: Lang; className?: string }) {
  return <Link className={className} href={href(lang, "/pushed")}>{PRESSURE_COPY[lang].title}</Link>;
}
