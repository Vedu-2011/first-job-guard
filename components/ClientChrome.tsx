"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { t, type Lang } from "@/lib/i18n";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
const DISMISS_KEY = "fjg.install.dismissed";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Service worker, offline banner and the "Add to Home Screen" prompt. */
export function ClientChrome({ lang }: { lang: Lang }) {
  const d = t(lang);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* offline support is a bonus; the app works without it */
      });
    }
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      /* ignore */
    }
    if (dismissed) return;
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    let iosTimer: number | undefined;
    if (ios && !standalone) iosTimer = window.setTimeout(() => setIosHint(true), 0);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (iosTimer) window.clearTimeout(iosTimer);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setInstallEvt(null);
    setIosHint(false);
  };

  return (
    <>
      {!online && (
        <div className="wrap" role="status">
          <p className="banner">{d.shifts.offline}</p>
        </div>
      )}
      {(installEvt || iosHint) && (
        <div className="wrap" role="region" aria-label={d.install.title}>
          <div className="tint stack-12" style={{ marginTop: 8 }}>
            <p className="h3">{d.install.title}</p>
            <p className="small">{installEvt ? d.install.text : d.install.ios}</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {installEvt && (
                <button
                  className="btn btn-ink btn-sm"
                  onClick={async () => {
                    await installEvt.prompt();
                    dismiss();
                  }}
                >
                  {d.install.add}
                </button>
              )}
              <button className="btn btn-ghost btn-sm" onClick={dismiss}>{d.install.later}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
