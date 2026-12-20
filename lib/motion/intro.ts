"use client";
import { SplitText } from "gsap/SplitText";
import { EASE, countUp, endIntroWait, setupGsap, splitWords } from "./gsap";

/** When the preloader runs, everything else starts after its wipe has begun to clear. */
const BASE_WITH_PRELOADER = 0.4;
const BASE_PLAIN = 0.05;
const CHAR_STAGGER = 0.022;

/**
 * The first 2.5 s of the home page, as ONE master timeline:
 * preloader closes to a slot → headline letters rise and un-blur → the clip tile opens inside the first line and
 * pushes the last word to the edge → the 3D clock drops in with a soft bounce → 25.5 h counts up →
 * one hole is punched per shift → the verdict chip snaps on. Everything is still by ~2.45 s.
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
    // closes to a thin slot in the middle, like a time card pulled out of the clock
    tl.to(pre, { clipPath: "inset(50% 0% 50% 0%)", duration: 0.5, ease: "power3.inOut" }, 0.1)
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

  const sub = q(".fx-hero .fx-sub");
  if (sub) splits.push(splitWords(sub, { delay: base + 0.5, stagger: 0.022 }));

  const rise = gsap.utils.toArray<HTMLElement>(".fx-hero [data-intro='rise']");
  tl.set(rise, { visibility: "visible" }, base + 0.55)
    .from(rise, { y: 46, duration: 0.8, stagger: 0.08, clearProps: "transform" }, base + 0.55);

  const num = q(".fx-hero [data-count]");
  const count = num ? countUp(num, { duration: 1.0, locale: "en-US" }) : null;
  if (count) tl.add(count, base + 0.55); // counts from the moment it appears, never sits at 0

  const holes = q(".fx-hero [data-intro='holes']");
  if (holes) {
    tl.set(holes, { visibility: "visible" }, base + 1.2)
      .from(holes.children, { scale: 0, duration: 0.3, stagger: 0.06, ease: EASE.stamp }, base + 1.2);
  }

  const verdict = q(".fx-hero [data-intro='verdict']");
  if (verdict) {
    tl.set(verdict, { visibility: "visible" }, base + 1.65)
      .fromTo(verdict, { scale: 0.7, clipPath: "inset(0% 100% 0% 0% round 999px)" },
        { scale: 1, clipPath: "inset(0% 0% 0% 0% round 999px)", duration: 0.4, ease: EASE.stamp, clearProps: "transform,clipPath" }, base + 1.65);
  }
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
  gsap.to(".fx-hero .fx-copy, .fx-hero .hero-result", { y: -80, ease: "none", scrollTrigger: { ...scrub } });
}
