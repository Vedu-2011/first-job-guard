import type { ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import { Shell } from "../Shell";

/** A narrow page body inside the shell. */
export function PageBody({ lang, path, children, wide = false }: { lang: Lang; path: string; children: ReactNode; wide?: boolean }) {
  return (
    <Shell lang={lang} path={path}>
      <div className="wrap page">
        <div className={wide ? undefined : "read"}>{children}</div>
      </div>
    </Shell>
  );
}
