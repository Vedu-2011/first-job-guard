"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { preload } from "react-dom";
import stillAvif from "@/public/3d/clock-r4.avif";
import stillWebp from "@/public/3d/clock-r4.webp";
import { CLOCK_READY_EVENT, INTRO_DONE_EVENT, prefersReducedMotion } from "@/lib/motion/prefs";

const ClockScene = dynamic(() => import("./three/ClockScene"), { ssr: false, loading: () => null });
const MIN_3D_WIDTH = 768;
const INTRO_FALLBACK_MS = 2700; // the head script's safety timer is 2.6 s

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** The 3D time clock. A still picture paints first (and stays on phones, without WebGL, and with reduced motion).
 *  On wide screens the live scene loads once the intro has finished and the page is idle, inside `.clock-fly`,
 *  which HomeMotion moves from the hero into the first "how it works" scene as you scroll (the bridge). */
export function ClockStage() {
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);
  preload(stillAvif.src, { as: "image", type: "image/avif", fetchPriority: "high" });

  useEffect(() => {
    if (window.innerWidth < MIN_3D_WIDTH || prefersReducedMotion() || !webglOk()) return;
    let started = false;
    let idle = 0;
    const start = () => {
      if (started) return;
      started = true;
      idle = window.requestIdleCallback ? window.requestIdleCallback(() => setLive(true), { timeout: 600 }) : window.setTimeout(() => setLive(true), 200);
    };
    const waiting = document.documentElement.classList.contains("mw");
    const fallback = waiting ? window.setTimeout(start, INTRO_FALLBACK_MS) : 0;
    if (waiting) window.addEventListener(INTRO_DONE_EVENT, start, { once: true });
    else start();
    return () => {
      window.removeEventListener(INTRO_DONE_EVENT, start);
      window.clearTimeout(fallback);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    if (ready) window.dispatchEvent(new Event(CLOCK_READY_EVENT));
  }, [ready]);

  return (
    <div className={`clock-stage${ready ? " is-live" : ""}`} aria-hidden="true">
      <picture>
        <source srcSet={stillAvif.src} type="image/avif" />
        {/* The biggest thing on a phone's first screen, so it has to paint with the headline: ready-made small files (made from
            clock-r4.png, same 720 px size) instead of the image optimizer, and decoded in the same frame as the text. */}
        <img className="clock-still" src={stillWebp.src} alt="" width={720} height={720} fetchPriority="high" decoding="sync" />
      </picture>
      {live && (
        <div className="clock-fly">
          <ClockScene onReady={() => setReady(true)} />
        </div>
      )}
    </div>
  );
}
