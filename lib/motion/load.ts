"use client";
import { prefersReducedMotion } from "./prefs";

const WIDE_QUERY = "(min-width: 768px)"; // same width as INTRO_WAIT_SCRIPT: only these screens have a load intro
const IDLE_TIMEOUT_MS = 1000;

/** Runs `fn` once the page has loaded and the browser has a free moment. Returns a cancel function. */
export function afterPageLoad(fn: () => void): () => void {
  let idle = 0;
  const hasIdle = typeof window.requestIdleCallback === "function"; // Safari has none
  const wait = () => { idle = hasIdle ? window.requestIdleCallback(fn, { timeout: IDLE_TIMEOUT_MS }) : window.setTimeout(fn, 200); };
  if (document.readyState === "complete") wait();
  else window.addEventListener("load", wait, { once: true });
  return () => {
    window.removeEventListener("load", wait);
    if (hasIdle) window.cancelIdleCallback(idle);
    else window.clearTimeout(idle);
  };
}

/**
 * Loads an animation module, then runs it. Wide screens start at once, because the load intro needs it.
 * Phones have no intro, so there the words and the picture come first and the animation code comes after the page load.
 * If the download fails, the page simply stays still. Returns a cleanup function for useEffect.
 */
export function withMotion<T>(load: () => Promise<T>, run: (mod: T) => void | (() => void)): () => void {
  if (prefersReducedMotion()) return () => {};
  let alive = true;
  let off: void | (() => void);
  const start = () => { load().then((mod) => { if (alive) off = run(mod); }, () => undefined); };
  const cancel = window.matchMedia(WIDE_QUERY).matches ? (start(), undefined) : afterPageLoad(start);
  return () => { alive = false; cancel?.(); off?.(); };
}
