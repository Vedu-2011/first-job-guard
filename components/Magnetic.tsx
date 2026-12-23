"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion, setupGsap } from "@/lib/motion/gsap";

const PULL = 0.22; // how far the button follows the pointer (share of the distance)

/** The main button leans toward the pointer a little (mouse only, never with reduced motion). */
export function Magnetic({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const gsap = setupGsap();
    const x = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
    const y = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - (r.left + r.width / 2)) * PULL);
      y((e.clientY - (r.top + r.height / 2)) * PULL);
    };
    const leave = () => { x(0); y(0); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <span ref={ref} className="magnetic">{children}</span>;
}
