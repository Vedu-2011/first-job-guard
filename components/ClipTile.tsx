"use client";
import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion/gsap";

const IN_VIEW_SHARE = 0.25;

/** A short, silent, looping recording of the real app (made by scripts/record-clips.mjs).
 *  The still poster paints first; the clip only downloads and plays while it is on screen.
 *  Reduced motion: the poster stays, nothing plays. Decorative, so hidden from screen readers. */
export function ClipTile({ name }: { name: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || prefersReducedMotion()) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) { video.pause(); return; }
      // Browsers may refuse to autoplay (data saver, low power). The poster is the fallback, so there is nothing to report.
      video.play().catch(() => undefined);
    }, { threshold: IN_VIEW_SHARE });
    io.observe(video);
    return () => io.disconnect();
  }, []);
  return (
    <video ref={ref} className="clip" muted loop playsInline preload="none" poster={`/clips/${name}.jpg`} aria-hidden="true" tabIndex={-1}>
      <source src={`/clips/${name}.mp4`} type="video/mp4" />
    </video>
  );
}
