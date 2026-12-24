"use client";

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
