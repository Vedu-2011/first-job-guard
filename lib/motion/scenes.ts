"use client";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CLOCK_READY_EVENT, setupGsap } from "./gsap";

/** Dim fill for words that have not been "read" yet. Only -webkit-text-fill-color changes, `color` stays full
 *  contrast, so axe and screen readers always see the real color. */
const DIM = "rgb(251 250 244 / 0.42)";
const LIT = "rgb(251 250 244 / 1)";
const CLOCK_SIZE_IN_SCENE = 1.05; // the clock arrives full size where the first panel will appear
const SEGMENT_VH = 0.75; // scroll length of one pinned step, in screen heights
const HANDOVER = 0.7; // share of the first step the clock takes to shrink away

function splitFill(el: HTMLElement, splits: SplitText[]) {
  const s = SplitText.create(el, { type: "words", wordsClass: "w", aria: "none" });
  splits.push(s);
  setupGsap().set(s.words, { webkitTextFillColor: DIM });
  return s.words as HTMLElement[];
}

/** Phones and tablets: each step title fills in word by word as it scrolls up the screen. */
export function stepFills(splits: SplitText[]) {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-fill]").forEach((el) => {
    const words = splitFill(el, splits);
    gsap.to(words, { webkitTextFillColor: LIT, stagger: 0.1, ease: "none",
      scrollTrigger: { trigger: el, start: "top 88%", end: "top 55%", scrub: 0.5 } });
  });
}

/** The dark scene opens like a rounded window growing to full screen as it scrolls in. */
export function frameWipe(sec: HTMLElement) {
  setupGsap().fromTo(sec, { clipPath: "inset(7% 5% 0% 5% round 48px)" },
    { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "top top", scrub: 0.4 } });
}

/**
 * Wide screens: the "how it works" section pins; the 3D clock flies in from the hero, shrinks into the spot where the
 * time card appears, and hands over to it (see clockBridge). Then the shift result and the drafted message slide up over it.
 * Each step title fills word by word during its own segment. Returns a cleanup.
 */
export function pinnedScenes(sec: HTMLElement, splits: SplitText[]) {
  const gsap = setupGsap();
  sec.classList.add("is-pinned");
  const panels = gsap.utils.toArray<HTMLElement>("[data-panel]", sec);
  const inner = panels.map((p) => p.querySelector<HTMLElement>("[data-tilt]") ?? p);
  const steps = gsap.utils.toArray<HTMLElement>("[data-step]", sec);
  const fills = gsap.utils.toArray<HTMLElement>("[data-fill]", sec).map((el) => splitFill(el, splits));
  const setActive = (i: number) => steps.forEach((s, k) => s.classList.toggle("is-on", k === i));
  setActive(0);
  gsap.set(panels.slice(1), { yPercent: 115, rotate: 3 });

  const segments = panels.length; // one per step
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: sec, start: "top top", end: `+=${segments * SEGMENT_VH * 100}%`, pin: true, scrub: 0.6,
      onUpdate: (self) => setActive(Math.min(segments - 1, Math.floor(self.progress * segments * 1.1))),
    },
  });
  // segment 1: the clock hands over to the time card
  tl.addLabel("s0")
    .fromTo(inner[0], { scale: 0.6, clipPath: "inset(50% 50% 50% 50% round 40px)" },
      { scale: 1, clipPath: "inset(0% 0% 0% 0% round 20px)", ease: "power2.out", duration: 1 }, "s0");
  if (fills[0]) tl.to(fills[0], { webkitTextFillColor: LIT, stagger: 0.08, ease: "none", duration: 0.6 }, "s0");
  // segments 2..n: the next panel slides up over the last
  panels.slice(1).forEach((p, i) => {
    tl.addLabel(`s${i + 1}`)
      .to(p, { yPercent: 0, rotate: i % 2 ? 1.2 : -1.2, ease: "none", duration: 1 }, `s${i + 1}`)
      .to(panels[i], { scale: 0.92, ease: "none", duration: 1 }, `s${i + 1}`);
    const words = fills[i + 1];
    if (words) tl.to(words, { webkitTextFillColor: LIT, stagger: 0.08, ease: "none", duration: 0.6 }, `s${i + 1}`);
  });
  tl.to({}, { duration: 0.4 });
  const bridge = clockBridge(sec, panels[0], tl.scrollTrigger);
  ScrollTrigger.refresh();
  return () => {
    bridge();
    sec.classList.remove("is-pinned");
    steps.forEach((s) => s.classList.remove("is-on"));
  };
}

/**
 * The bridge: as the scene scrolls in, the hero's clock travels to where the first panel sits, stays there while the
 * scene is pinned, then shrinks away as the time card grows out of the same spot. Everything is measured live each
 * frame from where things are on screen, so it never drifts after fonts load or the window resizes, it reverses
 * cleanly, and it works whether the live clock is already there or arrives later.
 */
function clockBridge(sec: HTMLElement, target: HTMLElement, pin: ScrollTrigger | undefined) {
  const gsap = setupGsap();
  const stage = document.querySelector<HTMLElement>(".hero .clock-stage");
  if (!stage) return () => {};
  const ease = gsap.parseEase("power2.inOut");
  const clamp = gsap.utils.clamp(0, 1);
  const segments = Math.max(1, sec.querySelectorAll("[data-panel]").length);
  const tick = () => {
    const fly = stage.querySelector<HTMLElement>(".clock-fly");
    if (!fly) return;
    const s = stage.getBoundingClientRect(); // the stage itself never moves with the bridge
    const h = sec.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    if (h.top > window.innerHeight) { gsap.set(fly, { x: 0, y: 0, scale: 1, rotate: 0, visibility: "visible" }); return; }
    const p = ease(clamp(1 - h.top / window.innerHeight)); // 0 when the scene enters, 1 when it pins
    const gone = clamp(((pin?.progress ?? 0) * segments) / HANDOVER); // shrinks into the time card
    // where the panel's center will be once the scene is pinned (scene top at 0), relative to the stage center now
    const tx = t.left + t.width / 2 - (s.left + s.width / 2);
    const ty = t.top - h.top + t.height / 2 - (s.top + s.height / 2);
    gsap.set(fly, {
      x: tx * p,
      y: ty * p,
      scale: (1 + (CLOCK_SIZE_IN_SCENE - 1) * p) * (1 - gone),
      rotate: 25 * gone,
      visibility: gone >= 1 ? "hidden" : "visible",
    });
  };
  gsap.ticker.add(tick);
  window.addEventListener(CLOCK_READY_EVENT, tick);
  return () => {
    gsap.ticker.remove(tick);
    window.removeEventListener(CLOCK_READY_EVENT, tick);
  };
}

const NAV_LINE = 60; // px from the top: where the floating capsule sits

/** While a dark scene is under the floating capsule, <html> gets `on-dark` (the capsule turns light and the edge glow
 *  goes away). Created after the pinned scene so its start/end include the pin spacing. Returns a cleanup. */
export function darkNav() {
  const under = new Set<Element>();
  const root = document.documentElement;
  const triggers = Array.from(document.querySelectorAll<HTMLElement>("[data-dark], footer.site")).map((el) =>
    ScrollTrigger.create({
      trigger: el, start: `top ${NAV_LINE}px`, end: `bottom ${NAV_LINE}px`,
      onToggle: (self) => {
        if (self.isActive) under.add(el); else under.delete(el);
        root.classList.toggle("on-dark", under.size > 0);
      },
    }));
  return () => { triggers.forEach((t) => t.kill()); root.classList.remove("on-dark"); };
}

/** The 5,272 grows from 80% to full size as its screen scrolls in, and the privacy screen rises over it like a sheet:
 *  its rounded top flattens as it reaches the top. Transform and border-radius only. */
export function statAndSheet() {
  const gsap = setupGsap();
  const num = document.querySelector<HTMLElement>("[data-stat] .num");
  if (num) gsap.fromTo(num, { scale: 0.8, transformOrigin: "0% 100%" },
    { scale: 1, ease: "none", scrollTrigger: { trigger: num, start: "top bottom", end: "center center", scrub: 0.5 } });
  const sheet = document.querySelector<HTMLElement>(".big-yours");
  if (sheet) gsap.fromTo(sheet, { borderRadius: "64px 64px 0px 0px" },
    { borderRadius: "0px 0px 0px 0px", ease: "none", scrollTrigger: { trigger: sheet, start: "top bottom", end: "top top", scrub: 0.4 } });
}
