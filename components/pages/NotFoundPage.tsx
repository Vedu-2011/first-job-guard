import Link from "next/link";
import { href, t, type Lang } from "@/lib/i18n";
import { PageBody } from "./simple";

/** The friendly 404, in the language of the address. */
export function NotFoundPage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const en = lang === "en";
  return (
    <PageBody lang={lang} path="/">
      <div className="stack-20">
        <h1 className="h1">{en ? "I can't find that page." : "No encuentro esa página."}</h1>
        <p>{en ? "The link may be old or have a typo. Your shifts are still saved on this device." : "El enlace puede ser viejo o tener un error. Tus turnos siguen guardados en este dispositivo."}</p>
        <div className="btn-row row-lg">
          <Link className="btn btn-ink" href={href(lang, "/shifts")}>{d.home.ctaShifts}</Link>
          <Link className="btn btn-white" href={href(lang, "/")}>{d.nav.home}</Link>
        </div>
      </div>
    </PageBody>
  );
}
