"use client";
import type { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { setupGsap, splitLines } from "@/lib/motion/gsap";
import { endIntroWait, introAllowed } from "@/lib/motion/prefs";
import { heroIntro, heroParallax } from "@/lib/motion/intro";
import { backgroundWord, darkNav, punchScene, reelScene, scrubStatement, sheetTops, stackedSteps } from "@/lib/motion/scenes";
import { attachTilt } from "@/lib/motion/tilt";

const REVEAL_LINE = 0.88; // same place as the "top 88%" trigger in splitLines
const PIN_QUERY = "(min-width: 1024px)";

/** Home page choreography: the load intro, hero parallax, the pinned punch scene (with the 3D clock as the bridge),
 *  the scrubbed statement, the clip reel, the background word, line reveals and tilt. Returns its cleanup.
 *  components/HomeMotion.tsx loads this file and never calls it with reduced motion. */
export function startHomeMotion(): () => void {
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
    document.querySelectorAll<HTMLElement>("[data-reveal='lines']").forEach((el) => {
      // this file can arrive after someone has scrolled: a heading they can already read stays as it is
      if (el.getBoundingClientRect().top < window.innerHeight * REVEAL_LINE) return;
      splits.push(splitLines(el, { scroll: true }));
    });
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
}
