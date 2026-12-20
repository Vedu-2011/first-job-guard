import type { Finding } from "@/lib/schema";
import { t, type Lang } from "@/lib/i18n";
import { translateCite } from "@/lib/rules/live/adapt";
import { VerdictChip } from "./VerdictChip";

/** One finding: plain words, why, and the official source link. */
export function FindingBlock({ f, lang, chip = false }: { f: Finding; lang: Lang; chip?: boolean }) {
  const d = t(lang);
  return (
    <div className={`finding fill-${f.verdict}`}>
      {chip && <VerdictChip v={f.verdict} lang={lang} />}
      <p className="what">{lang === "en" ? f.plain_words : f.plain_words_es}</p>
      <p className="small">{lang === "en" ? f.why : f.why_es}</p>
      <a className="src-chip" href={f.source_url} target="_blank" rel="noopener noreferrer">
        {d.readLaw} · {translateCite(f.cite, lang)}
      </a>
    </div>
  );
}
