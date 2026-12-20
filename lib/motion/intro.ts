"use client";
import type { SplitText } from "gsap/SplitText";
import { EASE, countUp, endIntroWait, setupGsap, splitLines, splitWords } from "./gsap";

/** When the preloader runs, everything else starts after its wipe has begun to clear. */
const BASE_WITH_PRELOADER = 0.45;
const BASE_PLAIN = 0.05;

/**
 * The first 2.5 s of the home page, as ONE timeline:
 * preloader wipe → headline lines rise and un-blur → the 3D clock eases in → 25.5 h counts up →
 * the punched holes appear one per shift → the verdict chip snaps on. Ends in a clean state by ~2.5 s.
 * Never animates opacity on text (axe reads mid-states); clip-path, transform and blur only.
 */
export function heroIntro(splits: SplitText[]) {
  const gsap = setupGsap();
  const q = (s: string) => document.querySelector<HTMLElement>(s);
  const hasPreloader = document.documentElement.classList.contains("pl");
  const base = hasPreloader ? BASE_WITH_PRELOADER : BASE_PLAIN;
  const tl = gsap.timeline({ defaults: { ease: EASE.out }, onComplete: endIntroWait });

  const pre = q(".preload");
  if (hasPreloader && pre) {
    // closes to a thin slot in the middle, like a time card pulled out of the clock
    tl.to(pre, { clipPath: "inset(50% 0% 50% 0%)", duration: 0.5, ease: "power3.inOut" }, 0.15)
      .set(pre, { display: "none" });
  }

  const claim = q(".hero .claim");
  const sub = q(".hero .sub");
  if (claim) splits.push(splitLines(claim, { delay: base, stagger: 0.09, duration: 0.9 }));
  if (sub) splits.push(splitWords(sub, { delay: base + 0.4, stagger: 0.022 }));

  const clock = q(".hero [data-intro='clock']");
  if (clock) {
    tl.set(clock, { visibility: "visible" }, base)
      .fromTo(clock, { y: 90, scale: 0.8, rotate: -8, filter: "blur(6px)" },
        { y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: 1.15, clearProps: "transform,filter" }, base + 0.2);
  }

  const rise = gsap.utils.toArray<HTMLElement>(".hero [data-intro='rise']");
  tl.set(rise, { visibility: "visible" }, base + 0.45)
    .from(rise, { y: 40, duration: 0.8, stagger: 0.08, clearProps: "transform" }, base + 0.45);

  const num = q(".hero [data-count]");
  const count = num ? countUp(num, { duration: 1.0, locale: "en-US" }) : null;
  if (count) tl.add(count, base + 0.45); // counts from the moment it appears, never sits at 0

  const holes = q(".hero [data-intro='holes']");
  if (holes) {
    tl.set(holes, { visibility: "visible" }, base + 1.15)
      .from(holes.children, { scale: 0, duration: 0.3, stagger: 0.07, ease: EASE.stamp }, base + 1.15);
  }

  const verdict = q(".hero [data-intro='verdict']");
  if (verdict) {
    tl.set(verdict, { visibility: "visible" }, base + 1.6)
      .fromTo(verdict, { scale: 0.7, clipPath: "inset(0% 100% 0% 0% round 999px)" },
        { scale: 1, clipPath: "inset(0% 0% 0% 0% round 999px)", duration: 0.42, ease: EASE.stamp, clearProps: "transform,clipPath" }, base + 1.6);
  }
  return tl;
}

/** While the hero scrolls away, the headline drifts up faster than the page (parallax). */
export function heroParallax() {
  const gsap = setupGsap();
  const hero = document.querySelector<HTMLElement>(".hero");
  if (!hero) return;
  const scrub = { trigger: hero, start: "top top", end: "bottom top", scrub: 0.4 };
  gsap.to(".hero .claim", { yPercent: -22, ease: "none", scrollTrigger: scrub });
  gsap.to(".hero .hero-copy", { y: -70, ease: "none", scrollTrigger: { ...scrub } });
}
