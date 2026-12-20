"use client";
import { useEffect } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SplitText } from "gsap/SplitText";
import { EASE, countUp, endIntroWait, introAllowed, prefersReducedMotion, setupGsap, splitLines, splitWords } from "@/lib/motion/gsap";
import type { Lang } from "@/lib/i18n";

const PIN_QUERY = "(min-width: 1024px)";

/** Home page choreography. Hero intro (ends by ~2.4 s), scroll count-up, the pinned "how it works", line reveals. */
export function HomeMotion({ lang }: { lang: Lang }) {
  useEffect(() => {
    if (prefersReducedMotion()) { endIntroWait(); return; }
    const gsap = setupGsap();
    const splits: SplitText[] = [];
    const locale = lang === "es" ? "es-US" : "en-US";
    const ctx = gsap.context(() => {
      // 1. hero intro, only if the head script is still holding the pieces hidden
      if (introAllowed()) {
        const q = (s: string) => document.querySelector<HTMLElement>(s);
        const claim = q(".hero .claim");
        const sub = q(".hero .sub");
        const tl = gsap.timeline({ defaults: { ease: EASE.out }, onComplete: endIntroWait });
        if (claim) splits.push(splitLines(claim, { stagger: 0.09 }));
        if (sub) splits.push(splitWords(sub, { delay: 0.45, stagger: 0.025 }));
        const rise = gsap.utils.toArray<HTMLElement>(".hero [data-intro='rise']");
        tl.set(rise, { visibility: "visible" }, 0)
          .from(rise, { y: 36, duration: 0.8, stagger: 0.1 }, 0.6);
        const num = q(".hero [data-count]");
        const c = num ? countUp(num, { duration: 1.1, locale: "en-US" }) : null;
        if (c) tl.add(c, 0.85);
        const stamp = q(".hero [data-intro='stamp']");
        if (stamp) {
          tl.set(stamp, { visibility: "visible" }, 1.85)
            .fromTo(stamp, { scale: 2.4, rotate: -18, clipPath: "circle(0% at 50% 50%)" },
              { scale: 1, rotate: -7, clipPath: "circle(90% at 50% 50%)", duration: 0.42, ease: EASE.stamp, clearProps: "clipPath" }, 1.85);
        }
      } else {
        endIntroWait();
      }

      // 2. the 5,272 band counts up when it scrolls into view
      document.querySelectorAll<HTMLElement>("[data-count-scroll]").forEach((el) => {
        const to = Number(el.dataset.countScroll);
        const fmt = new Intl.NumberFormat(locale);
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight) return; // already on screen: keep the final value
        const st = { v: 0 };
        el.textContent = fmt.format(0);
        gsap.to(st, {
          v: to, duration: 1.4, ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
          onUpdate: () => { el.textContent = fmt.format(Math.round(st.v)); },
          onComplete: () => { el.textContent = fmt.format(to); },
        });
      });

      // 3. section headlines rise line by line on scroll
      document.querySelectorAll<HTMLElement>("[data-reveal='lines']").forEach((el) => {
        splits.push(splitLines(el, { scroll: true }));
      });
    });

    // 4. pinned "how it works" on wide screens: the real app panels stack one over the other as you scroll
    const mm = gsap.matchMedia();
    mm.add(PIN_QUERY, () => {
      const sec = document.querySelector<HTMLElement>("[data-how]");
      if (!sec) return;
      sec.classList.add("is-pinned");
      const panels = gsap.utils.toArray<HTMLElement>("[data-panel]", sec);
      const steps = gsap.utils.toArray<HTMLElement>("[data-step]", sec);
      const setActive = (i: number) => steps.forEach((s, k) => s.classList.toggle("is-on", k === i));
      setActive(0);
      gsap.set(panels.slice(1), { yPercent: 115, rotate: 3 });
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sec, start: "top top", end: `+=${panels.length * 70}%`, pin: true, scrub: 0.6,
          onUpdate: (self) => setActive(Math.min(panels.length - 1, Math.floor(self.progress * panels.length * 0.999))),
        },
      });
      panels.slice(1).forEach((p, i) => {
        tl.to(p, { yPercent: 0, rotate: i % 2 ? 1.2 : -1.2, ease: "none", duration: 1 })
          .to(panels[i], { scale: 0.92, ease: "none", duration: 1 }, "<");
      });
      tl.to({}, { duration: 0.4 });
      ScrollTrigger.refresh();
      return () => { sec.classList.remove("is-pinned"); steps.forEach((s) => s.classList.remove("is-on")); };
    });

    return () => {
      mm.revert();
      ctx.revert();
      splits.forEach((s) => s.revert());
    };
  }, [lang]);
  return null;
}
