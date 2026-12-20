"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion/gsap";

const ClockScene = dynamic(() => import("./three/ClockScene"), { ssr: false, loading: () => null });
const MIN_3D_WIDTH = 768;

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** The 3D time clock. A still picture paints first (and stays on phones, without WebGL, and with reduced motion);
 *  on wide screens the live scene loads after the page is idle and takes over once its first frame is drawn. */
export function ClockStage() {
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (window.innerWidth < MIN_3D_WIDTH || prefersReducedMotion() || !webglOk()) return;
    const start = () => setLive(true);
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 600 }) : window.setTimeout(start, 200);
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, []);

  return (
    <div className={`clock-stage${ready ? " is-live" : ""}`} aria-hidden="true">
      <Image className="clock-still" src="/3d/clock.png" alt="" width={720} height={720} loading="eager" sizes="(min-width: 768px) 34vw, 56vw" />
      {live && <ClockScene onReady={() => setReady(true)} />}
    </div>
  );
}
