"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { href, type Lang } from "@/lib/i18n";
import { afterPageLoad } from "@/lib/motion/load";

/** The store brings the whole rule book with it, so it comes after the page load instead of holding up the first screen. */
const loadStore = () => import("@/lib/client/store");

/** Loads Maya's made-up week, then opens a page. */
export function LoadSampleButton({ lang, label, to, variant = "btn-vest" }: { lang: Lang; label: string; to: string; variant?: string }) {
  const router = useRouter();
  // fetched ahead of the tap, so the button is instant and also works offline
  useEffect(() => afterPageLoad(() => { loadStore().catch(() => undefined); }), []);
  return (
    <button
      className={`btn ${variant}`}
      onClick={async () => {
        (await loadStore()).loadSample();
        router.push(href(lang, to));
      }}
    >
      {label}
    </button>
  );
}
