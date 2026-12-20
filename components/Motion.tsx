"use client";
import { useEffect } from "react";
import Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion, setupGsap } from "@/lib/motion/gsap";

/** Inline head script: on desktop with motion allowed, hide the intro pieces until GSAP reveals them (2.6 s safety timer). */
/** Inline head script: on desktop with motion allowed, hide the intro pieces until GSAP reveals them (2.6 s safety timer).
 *  On the home page, the first visit of a browser session also gets the short preloader wipe (class `pl`). */
export const INTRO_WAIT_SCRIPT =
  "try{var d=document.documentElement;if(matchMedia('(min-width:768px)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('mw');var p=location.pathname.replace(/\\/$/,'');if((p===''||p==='/es')&&!sessionStorage.getItem('jg-pl')){d.classList.add('pl');sessionStorage.setItem('jg-pl','1')}setTimeout(function(){d.classList.remove('mw','pl')},2600)}}catch(e){}";

/** Site-wide motion: Lenis smooth scroll driven by the GSAP ticker, with ScrollTrigger kept in sync. Off with reduced motion. */
export function Motion() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const gsap = setupGsap();
    const lenis = new Lenis({ autoRaf: false, lerp: 0.11, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
  return null;
}
