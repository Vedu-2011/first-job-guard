"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { withMotion } from "@/lib/motion/load";
import { prefersReducedMotion } from "@/lib/motion/prefs";

/** Inline head script: on desktop with motion allowed, hide the intro pieces until GSAP reveals them (2.6 s safety timer).
 *  On the home page, the first visit of a browser session also gets the short preloader wipe (class `pl`). */
export const INTRO_WAIT_SCRIPT =
  "try{var d=document.documentElement;if(matchMedia('(min-width:768px)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('mw');var p=location.pathname.replace(/\\/$/,'');if((p===''||p==='/es')&&!sessionStorage.getItem('jg-pl')){d.classList.add('pl');sessionStorage.setItem('jg-pl','1')}setTimeout(function(){d.classList.remove('mw','pl')},2600)}}catch(e){}";

const WIPE_SECONDS = 0.7;
const LIGHT_FOLLOW_SECONDS = 0.9;

/** Site-wide motion: Lenis smooth scroll driven by the GSAP ticker (ScrollTrigger kept in sync), a soft light that
 *  follows the mouse, and a yellow wipe that lifts off each new page. All off with reduced motion.
 *  GSAP and Lenis download separately (see withMotion), so they never hold up the first screen. */
export function Motion() {
  const pathname = usePathname();
  const wipe = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const firstPath = useRef(pathname);
  const engine = useRef<typeof import("@/lib/motion/gsap") | null>(null);

  useEffect(() => withMotion(() => import("@/lib/motion/smooth"), (m) => m.smoothScroll()), []);
  useEffect(() => withMotion(() => import("@/lib/motion/gsap"), (m) => { engine.current = m; }), []);

  // the soft light under the cursor (mouse only)
  useEffect(() => {
    const el = light.current;
    if (!el || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    return withMotion(() => import("@/lib/motion/gsap"), ({ setupGsap }) => {
      const gsap = setupGsap();
      const x = gsap.quickTo(el, "x", { duration: LIGHT_FOLLOW_SECONDS, ease: "power3.out" });
      const y = gsap.quickTo(el, "y", { duration: LIGHT_FOLLOW_SECONDS, ease: "power3.out" });
      const move = (e: PointerEvent) => { el.classList.add("is-on"); x(e.clientX); y(e.clientY); };
      window.addEventListener("pointermove", move, { passive: true });
      return () => window.removeEventListener("pointermove", move);
    });
  }, []);

  // route change: the new page is already there, so the yellow sheet starts closed over it and lifts away
  // (someone who taps a link before the animation code is in just gets the page, no wipe)
  useLayoutEffect(() => {
    const el = wipe.current;
    if (!el || pathname === firstPath.current || prefersReducedMotion()) { firstPath.current = ""; return; }
    firstPath.current = "";
    if (!engine.current) return;
    const { EASE, setupGsap } = engine.current;
    const gsap = setupGsap();
    const tween = gsap.fromTo(el, { clipPath: "inset(0% 0% 0% 0%)", visibility: "visible" },
      { clipPath: "inset(0% 0% 100% 0%)", duration: WIPE_SECONDS, ease: EASE.rise, onComplete: () => { gsap.set(el, { visibility: "hidden" }); } });
    return () => { tween.kill(); gsap.set(el, { visibility: "hidden" }); };
  }, [pathname]);

  return (
    <>
      <div ref={light} className="cursor-light" aria-hidden="true" />
      <div ref={wipe} className="route-wipe" aria-hidden="true" />
    </>
  );
}
