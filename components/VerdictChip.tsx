import type { Verdict } from "@/lib/schema";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";
import { VerdictIcon } from "./Icons";

export function VerdictChip({ v, lang }: { v: Verdict; lang: Lang }) {
  return (
    <span className={`chip chip-${v}`}>
      <VerdictIcon v={v} />
      {t(lang).verdict[v]}
    </span>
  );
}
