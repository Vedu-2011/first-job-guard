"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { href, t, type Lang } from "@/lib/i18n";
import { afterPageLoad } from "@/lib/motion/load";

/** The store brings the whole rule book with it, so it comes after the page load instead of holding up the first screen. */
const loadStore = () => import("@/lib/client/store");

/** Loads Maya's made-up week, then opens a page. Asks first if that would replace what the person saved. */
export function LoadSampleButton({ lang, label, to, variant = "btn-vest" }: { lang: Lang; label: string; to: string; variant?: string }) {
  const router = useRouter();
  const busy = useRef(false);
  const mounted = useRef(false);
  const [failed, setFailed] = useState(false);
  // fetched ahead of the tap, so the button is instant and also works offline
  useEffect(() => afterPageLoad(() => { loadStore().catch(() => undefined); }), []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const open = async () => {
    if (busy.current) return;
    busy.current = true;
    setFailed(false);
    try {
      const store = await loadStore();
      if (!mounted.current) return; // they went to another page meanwhile: leave their saved shifts alone
      if (store.hasOwnData() && !window.confirm(t(lang).home.sampleReplaces)) return;
      store.loadSample();
      router.push(href(lang, to));
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  };

  return (
    <>
      <button
        className={`btn ${variant}`}
        onClick={open}
      >
        {label}
      </button>
      {failed && <p className="banner" role="alert">{t(lang).errors.generic}</p>}
    </>
  );
}
