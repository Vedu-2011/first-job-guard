"use client";
import Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { setupGsap } from "./gsap";

/** Lenis smooth scroll driven by the GSAP ticker (ScrollTrigger kept in sync). Returns its cleanup. */
export function smoothScroll(): () => void {
  const gsap = setupGsap();
  // allowNestedScroll: the wheel scrolls a long text box (message draft, story) instead of the page behind it.
  // stopInertiaOnNavigate: a leftover glide never carries over, so a new page opens at its top.
  const lenis = new Lenis({ autoRaf: false, lerp: 0.11, anchors: true, allowNestedScroll: true, stopInertiaOnNavigate: true });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}
