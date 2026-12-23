"use client";
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion/prefs";

const IN_VIEW_SHARE = 0.25;

/** A short, silent, looping recording of the real app (made by scripts/record-clips.mjs).
 *  The still poster shows until the clip plays; the clip only downloads and plays while it is on screen.
 *  Clips further down the page (`later`) wait for the page load before fetching their poster, so they never slow the first screen.
 *  Reduced motion: the poster stays, nothing plays. Decorative, so hidden from screen readers. */
export function ClipTile({ name, later = false }: { name: string; later?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [showPoster, setShowPoster] = useState(!later);
  useEffect(() => {
    if (!later) return;
    const show = () => setShowPoster(true);
    const frame = document.readyState === "complete" ? requestAnimationFrame(show) : 0;
    window.addEventListener("load", show, { once: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("load", show); };
  }, [later]);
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
    <video ref={ref} className="clip" muted loop playsInline preload="none" poster={showPoster ? `/clips/${name}.jpg` : undefined} aria-hidden="true" tabIndex={-1}>
      <source src={`/clips/${name}.mp4`} type="video/mp4" />
    </video>
  );
}
