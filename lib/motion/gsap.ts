"use client";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

/** GSAP is free incl. SplitText / ScrollTrigger / CustomEase (Standard "no charge" license, see docs/DESIGN-DIRECTION.md). */
let ready = false;

/** Easing names used across the site. "jg-rise" = headline lines (house style), "jg-out" = UI entrances. */
export const EASE = { rise: "jg-rise", out: "jg-out", stamp: "jg-stamp" } as const;

export function setupGsap() {
  if (ready || typeof window === "undefined") return gsap;
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
  CustomEase.create(EASE.rise, "0.65,0,0.35,1");
  CustomEase.create(EASE.out, "0.23,1,0.32,1");
  // a rubber stamp: fast in, a tiny overshoot as the ink hits the card, then settle
  CustomEase.create(EASE.stamp, "M0,0 C0.2,0 0.3,1.18 0.55,1.08 0.75,1 0.85,1 1,1");
  ready = true;
  return gsap;
}

/** True when the person asked for less motion. Everything shows its final state at once. */
export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The page-load intro only runs when the inline head script marked the page "mw" (motion wait: desktop + motion OK)
 * and its 2.6 s safety timer has not fired yet. Otherwise the hero is already showing its final state, so we leave it.
 */
export function introAllowed() {
  return typeof document !== "undefined" && document.documentElement.classList.contains("mw") && !prefersReducedMotion();
}

/** Fired once the hero intro is over (or skipped), so heavy work like the 3D scene can start without janking it. */
export const INTRO_DONE_EVENT = "jg:intro-done";
/** Fired when the live 3D clock has drawn its first frame. */
export const CLOCK_READY_EVENT = "jg:clock-ready";

export function endIntroWait() {
  document.documentElement.classList.remove("mw", "pl");
  window.dispatchEvent(new Event(INTRO_DONE_EVENT));
}

/** Lines rise out of a mask and un-blur. Returns the SplitText so the caller can revert it. Never touches opacity (axe-safe). */
export function splitLines(el: Element, opts: { delay?: number; stagger?: number; duration?: number; scroll?: boolean } = {}) {
  const g = setupGsap();
  return SplitText.create(el, {
    type: "lines",
    autoSplit: true, // no mask: a mask would cut the blur into hard edges (loop 2 critique)
    aria: "none", // the split pieces keep their real text, so screen readers read it as before (no aria-label on <p>)
    onSplit(self) {
      g.set(el, { visibility: "visible" });
      return g.from(self.lines, {
        yPercent: 45,
        filter: "blur(14px)",
        duration: opts.duration ?? 0.95,
        ease: EASE.rise,
        stagger: opts.stagger ?? 0.08,
        delay: opts.delay ?? 0,
        clearProps: "filter,transform",
        scrollTrigger: opts.scroll ? { trigger: el, start: "top 88%", once: true } : undefined,
      });
    },
  });
}

/** Words rise from a mask, 60 ms apart. */
export function splitWords(el: Element, opts: { delay?: number; stagger?: number } = {}) {
  const g = setupGsap();
  return SplitText.create(el, {
    type: "words",
    mask: "words",
    aria: "none", // the split pieces keep their real text, so screen readers read it as before (no aria-label on <p>)
    onSplit(self) {
      g.set(el, { visibility: "visible" });
      return g.from(self.words, { yPercent: 110, duration: 0.7, ease: EASE.out, stagger: opts.stagger ?? 0.03, delay: opts.delay ?? 0 });
    },
  });
}

/** Counts a number up from 0 to its final value. The text already holds the final value, so no-JS and screenshots are right. */
export function countUp(el: HTMLElement, opts: { duration?: number; delay?: number; locale?: string } = {}) {
  const g = setupGsap();
  const to = Number(el.dataset.count);
  const decimals = Number(el.dataset.decimals ?? 0);
  if (!Number.isFinite(to)) return null;
  const fmt = new Intl.NumberFormat(opts.locale ?? "en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const state = { v: 0 };
  el.textContent = fmt.format(0);
  return g.to(state, {
    v: to,
    duration: opts.duration ?? 1.1,
    delay: opts.delay ?? 0,
    ease: "power3.out",
    onUpdate: () => { el.textContent = fmt.format(state.v); },
    onComplete: () => { el.textContent = fmt.format(to); },
  });
}
