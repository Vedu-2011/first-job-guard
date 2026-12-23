"use client";
import { setupGsap } from "./gsap";

const MAX_TILT_DEG = 5;

/** The app panels lean a few degrees toward the pointer (mouse only; callers skip this with reduced motion). */
export function attachTilt(): () => void {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return () => {};
  const gsap = setupGsap();
  const offs = Array.from(document.querySelectorAll<HTMLElement>("[data-tilt]")).map((el) => {
    gsap.set(el, { transformPerspective: 1000 });
    const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3.out" });
    const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 2 * MAX_TILT_DEG);
      rx(-((e.clientY - r.top) / r.height - 0.5) * 2 * MAX_TILT_DEG);
    };
    const leave = () => { rx(0); ry(0); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  });
  return () => offs.forEach((off) => off());
}
