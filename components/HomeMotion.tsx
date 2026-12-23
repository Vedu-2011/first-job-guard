"use client";
import { useEffect } from "react";
import { withMotion } from "@/lib/motion/load";
import { endIntroWait, prefersReducedMotion } from "@/lib/motion/prefs";

const loadHome = () => import("@/lib/motion/home");
// wide screens wait for the load intro (class `mw`), so its download starts now instead of after React is ready
if (typeof document !== "undefined" && document.documentElement.classList.contains("mw")) loadHome().catch(() => undefined);

/** Home page choreography lives in lib/motion/home.ts and downloads separately (see withMotion).
 *  Reduced motion: nothing moves, everything shows its final state at once. */
export function HomeMotion() {
  useEffect(() => {
    if (prefersReducedMotion()) { endIntroWait(); return; }
    return withMotion(loadHome, (m) => m.startHomeMotion());
  }, []);

  // Tab key on the swipe version of the reel (phones, zoomed-in pages, reduced motion): bring the focused card to the middle.
  // The pinned version does its own (reelScene), because there the row only moves with the page.
  useEffect(() => {
    const reel = document.querySelector<HTMLElement>("[data-reel]");
    const onFocus = (e: FocusEvent) => {
      if (!(e.target instanceof HTMLElement) || !e.target.matches(":focus-visible") || reel?.classList.contains("is-pinned")) return;
      e.target.closest(".fx-card")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
    };
    reel?.addEventListener("focusin", onFocus);
    return () => reel?.removeEventListener("focusin", onFocus);
  }, []);
  return null;
}
