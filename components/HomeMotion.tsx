"use client";
import { useEffect } from "react";
import type { SplitText } from "gsap/SplitText";
import { endIntroWait, introAllowed, prefersReducedMotion, setupGsap, splitLines } from "@/lib/motion/gsap";
import { heroIntro, heroParallax } from "@/lib/motion/intro";
import { darkNav, frameWipe, pinnedScenes, statAndSheet, stepFills } from "@/lib/motion/scenes";
import { attachTilt } from "@/lib/motion/tilt";
import type { Lang } from "@/lib/i18n";

const PIN_QUERY = "(min-width: 1024px)";
const SCROLL_COUNT_SECONDS = 1.4;

/** The 5,272 counts up when it scrolls into view (unless it is already on screen: then it keeps its final value). */
function scrollCounts(locale: string) {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-count-scroll]").forEach((el) => {
    const to = Number(el.dataset.countScroll);
    const fmt = new Intl.NumberFormat(locale);
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    const st = { v: 0 };
    el.textContent = fmt.format(0);
    gsap.to(st, {
      v: to, duration: SCROLL_COUNT_SECONDS, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 85%", once: true },
      onUpdate: () => { el.textContent = fmt.format(Math.round(st.v)); },
      onComplete: () => { el.textContent = fmt.format(to); },
    });
  });
}

/** Home page choreography: the load intro, hero parallax, the dark scenes (pinned on wide screens, with the 3D clock
 *  as the bridge), word fills, count-ups, line reveals and panel tilt. Reduced motion: nothing moves, final state at once. */
export function HomeMotion({ lang }: { lang: Lang }) {
  useEffect(() => {
    if (prefersReducedMotion()) { endIntroWait(); return; }
    const gsap = setupGsap();
    const splits: SplitText[] = [];
    const ctx = gsap.context(() => {
      if (introAllowed()) heroIntro(splits);
      else endIntroWait();
      heroParallax();
      scrollCounts(lang === "es" ? "es-US" : "en-US");
      document.querySelectorAll<HTMLElement>("[data-reveal='lines']").forEach((el) => splits.push(splitLines(el, { scroll: true })));
      const sec = document.querySelector<HTMLElement>("[data-how]");
      if (sec) frameWipe(sec);
      statAndSheet();
    });

    const mm = gsap.matchMedia();
    mm.add(PIN_QUERY, () => {
      const sec = document.querySelector<HTMLElement>("[data-how]");
      return sec ? pinnedScenes(sec, splits) : undefined;
    });
    mm.add(`not all and ${PIN_QUERY}`, () => { stepFills(splits); });
    const offTilt = attachTilt();
    const offDark = darkNav();

    return () => {
      offDark();
      offTilt();
      mm.revert();
      ctx.revert();
      splits.forEach((s) => s.revert());
    };
  }, [lang]);
  return null;
}
