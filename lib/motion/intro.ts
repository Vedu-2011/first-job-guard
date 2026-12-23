"use client";
import { SplitText } from "gsap/SplitText";
import { EASE, setupGsap } from "./gsap";
import { endIntroWait } from "./prefs";

/** When the preloader runs, everything else starts after its wipe has begun to clear. */
const BASE_WITH_PRELOADER = 0.4;
const BASE_PLAIN = 0.05;
const CHAR_STAGGER = 0.022;

/**
 * The first 2.5 s of the home page, as ONE master timeline:
 * preloader sheet lifts off → headline letters rise and un-blur → the clip tile opens inside the first line and
 * pushes the last word to the edge → the 3D clock drops in with a soft bounce → the sentence and the two buttons rise.
 * Everything is still by ~2 s. The first screen is the claim, one sentence, two buttons and the clock (DESIGN-GUIDE 4b):
 * the numbers and the result wait one scroll down.
 * Never animates opacity on text (axe reads mid-states): transform, blur, clip-path and flex only.
 */
export function heroIntro(splits: SplitText[]) {
  const gsap = setupGsap();
  const q = (s: string) => document.querySelector<HTMLElement>(s);
  const hasPreloader = document.documentElement.classList.contains("pl");
  const base = hasPreloader ? BASE_WITH_PRELOADER : BASE_PLAIN;
  const tl = gsap.timeline({ defaults: { ease: EASE.out }, onComplete: endIntroWait });

  const pre = q(".preload");
  if (hasPreloader && pre) {
    // the whole dark sheet lifts off in one clean move; the name leaves a beat ahead of it (never a frozen strip mid-screen)
    tl.to(pre.children, { yPercent: -160, duration: 0.45, ease: "power3.in" }, 0.05)
      .to(pre, { yPercent: -100, duration: 0.6, ease: "power3.inOut" }, 0.12)
      .set(pre, { display: "none" });
  }

  const show = q(".fx-claim-show");
  if (show) {
    // the visible headline is aria-hidden (the real text is in a sr-only span), so splitting it changes nothing for readers
    const split = SplitText.create(show.querySelectorAll("[data-chars]"), { type: "chars", aria: "none" });
    splits.push(split);
    const line1 = split.chars.filter((c) => c.closest(".fx-l1"));
    const line2 = split.chars.filter((c) => c.closest(".fx-l2"));
    const rise = { yPercent: 70, rotate: 5, filter: "blur(16px)", duration: 0.8, clearProps: "transform,filter" };
    tl.set(show, { visibility: "visible" }, base)
      .from(line1, { ...rise, stagger: CHAR_STAGGER }, base)
      .from(line2, { ...rise, stagger: CHAR_STAGGER * 1.4 }, base + 0.12);
  }

  const tile = q("[data-intro-tile]");
  if (tile) {
    tl.fromTo(tile, { flexGrow: 0, clipPath: "inset(50% 0% 50% 0% round 40px)" },
      { flexGrow: 1, clipPath: "inset(0% 0% 0% 0% round 0px)", duration: 0.95, ease: EASE.rise, clearProps: "flexGrow,clipPath" }, base + 0.3);
  }

  const clock = q(".fx-hero [data-intro='clock']");
  if (clock) {
    tl.set(clock, { visibility: "visible" }, base + 0.45)
      .fromTo(clock, { y: -260, rotate: -14, scale: 0.86 },
        { y: 0, rotate: 0, scale: 1, duration: 1.15, ease: "back.out(1.5)", clearProps: "transform" }, base + 0.45);
  }

  const rise = gsap.utils.toArray<HTMLElement>(".fx-hero [data-intro='rise']");
  tl.set(rise, { visibility: "visible" }, base + 0.55)
    .from(rise, { y: 46, duration: 0.8, stagger: 0.08, clearProps: "transform" }, base + 0.55);
  return tl;
}

/** While the hero scrolls away, its two headline lines slide apart and the copy drifts up faster than the page. */
export function heroParallax() {
  const gsap = setupGsap();
  const hero = document.querySelector<HTMLElement>(".fx-hero");
  if (!hero) return;
  const scrub = { trigger: hero, start: "top top", end: "bottom top", scrub: 0.4 };
  gsap.to(".fx-hero .fx-l1", { xPercent: -5, yPercent: -30, ease: "none", scrollTrigger: { ...scrub } });
  gsap.to(".fx-hero .fx-l2", { xPercent: 4, yPercent: -16, ease: "none", scrollTrigger: { ...scrub } });
  gsap.to(".fx-hero .fx-copy", { y: -80, ease: "none", scrollTrigger: { ...scrub } });
}
