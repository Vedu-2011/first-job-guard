"use client";
import { useEffect } from "react";
import type { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { endIntroWait, introAllowed, prefersReducedMotion, setupGsap, splitLines } from "@/lib/motion/gsap";
import { heroIntro, heroParallax } from "@/lib/motion/intro";
import { backgroundWord, darkNav, punchScene, reelScene, scrubStatement, sheetTops, stackedSteps } from "@/lib/motion/scenes";
import { attachTilt } from "@/lib/motion/tilt";

const PIN_QUERY = "(min-width: 1024px)";

/** Home page choreography: the load intro, hero parallax, the pinned punch scene (with the 3D clock as the bridge),
 *  the scrubbed statement, the clip reel, the background word, line reveals and tilt.
 *  Reduced motion: nothing moves, everything shows its final state at once. */
export function HomeMotion() {
  useEffect(() => {
    if (prefersReducedMotion()) { endIntroWait(); return; }
    const gsap = setupGsap();
    const splits: SplitText[] = [];
    const ctx = gsap.context(() => {
      if (introAllowed()) heroIntro(splits);
      else endIntroWait();
      heroParallax();
    });

    // pinned scenes first, in page order, so everything below them measures the extra scroll length
    const mm = gsap.matchMedia();
    mm.add(PIN_QUERY, () => {
      const punch = document.querySelector<HTMLElement>("[data-punch]");
      const offPunch = punch ? punchScene(punch) : undefined;
      scrubStatement(splits);
      const reel = document.querySelector<HTMLElement>("[data-reel]");
      const offReel = reel ? reelScene(reel) : undefined;
      return () => { offPunch?.(); offReel?.(); };
    });
    mm.add(`not all and ${PIN_QUERY}`, () => { stackedSteps(splits); scrubStatement(splits); });

    const after = gsap.context(() => {
      backgroundWord();
      sheetTops();
      document.querySelectorAll<HTMLElement>("[data-reveal='lines']").forEach((el) => splits.push(splitLines(el, { scroll: true })));
    });
    const offTilt = attachTilt();
    const offDark = darkNav();
    ScrollTrigger.refresh();

    return () => {
      offDark();
      offTilt();
      after.revert();
      mm.revert();
      ctx.revert();
      splits.forEach((s) => s.revert());
    };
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
