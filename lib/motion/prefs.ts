"use client";

/** Small helpers with no animation library in them, so the first screen never has to download GSAP to use them. */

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
