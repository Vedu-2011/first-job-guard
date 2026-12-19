"use client";
import { useRouter } from "next/navigation";
import { loadSample } from "@/lib/client/store";
import { href, type Lang } from "@/lib/i18n";

/** Loads Maya's made-up week, then opens a page. */
export function LoadSampleButton({ lang, label, to, variant = "btn-vest" }: { lang: Lang; label: string; to: string; variant?: string }) {
  const router = useRouter();
  return (
    <button
      className={`btn ${variant}`}
      onClick={() => {
        loadSample();
        router.push(href(lang, to));
      }}
    >
      {label}
    </button>
  );
}
