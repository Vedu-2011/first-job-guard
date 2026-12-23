"use client";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { resetClockState, clockState } from "./clockState";
import { EASE, setupGsap } from "./gsap";
import { CLOCK_READY_EVENT } from "./prefs";

/** Word fills only change -webkit-text-fill-color. axe reads the fill color, so even the "not yet filled" color
 *  keeps 3:1 (large text) on its background. */
const FILL = {
  dark: { dim: "rgb(251 250 244 / 0.42)", lit: "rgb(251 250 244 / 1)" }, // light words on a dark scene
  light: { dim: "rgb(21 19 15 / 0.5)", lit: "rgb(21 19 15 / 1)" }, // ink words on a light scene (0.5 keeps 3:1 on --page: axe reads the fill color)
} as const;

/** The pinned scene's script, in timeline seconds (the scroll scrubs through it). */
const T = {
  punch: 0.45, // the card starts going into the clock
  result: 1.2, // the real result comes out
  message: 2.5, // the drafted message slides over
  end: 3.5,
} as const;
const PIN_SCREENS = 3.2; // scroll length of the pinned scene, in screen heights
const STEP_SWAP_SECONDS = 0.4;

function splitWordsFill(el: HTMLElement, splits: SplitText[], dim: string): HTMLElement[] {
  const s = SplitText.create(el, { type: "words", wordsClass: "w", aria: "none" });
  splits.push(s);
  setupGsap().set(s.words, { webkitTextFillColor: dim });
  return s.words as HTMLElement[];
}

/** (a) The statement: its words fill from pale to ink as it crosses the screen, and the marker wipes in behind the number. */
export function scrubStatement(splits: SplitText[]): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-scrub-fill]").forEach((el) => {
    const words = splitWordsFill(el, splits, FILL.light.dim);
    const mark = el.querySelector<HTMLElement>(".fx-say-n");
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 84%", end: "bottom 64%", scrub: 0.5 } });
    if (mark) tl.fromTo(mark, { "--mark": 0 }, { "--mark": 1, ease: "none", duration: 0.25 }, 0);
    tl.to(words, { webkitTextFillColor: FILL.light.lit, stagger: 0.08, ease: "none", duration: 0.3 }, 0.05);
  });
}

/** Phones and tablets: the steps stay stacked. Each title fills word by word and its panel rises as it scrolls in. */
export function stackedSteps(splits: SplitText[]): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-punch] .fx-step-h").forEach((el) => {
    const words = splitWordsFill(el, splits, FILL.dark.dim);
    gsap.to(words, { webkitTextFillColor: FILL.dark.lit, stagger: 0.1, ease: "none",
      scrollTrigger: { trigger: el, start: "top 88%", end: "top 55%", scrub: 0.5 } });
  });
  document.querySelectorAll<HTMLElement>("[data-punch] [data-panel]").forEach((el) => {
    gsap.fromTo(el, { y: 70, scale: 0.94, rotate: 1.5 }, { y: 0, scale: 1, rotate: 0, ease: "none",
      scrollTrigger: { trigger: el, start: "top 96%", end: "top 62%", scrub: 0.5 } });
  });
}

/**
 * (b) Wide screens: the scene pins. The 3D clock flies in from the hero (clockBridge), the time card is pushed into it,
 * the hands sweep to the end of the shift, the real result comes out of the clock, then the drafted message slides
 * over it. One step text shows at a time. Returns a cleanup.
 */
export function punchScene(sec: HTMLElement): () => void {
  const gsap = setupGsap();
  sec.classList.add("is-pinned");
  const panels = gsap.utils.toArray<HTMLElement>("[data-panel]", sec);
  const steps = gsap.utils.toArray<HTMLElement>("[data-step]", sec);
  const texts = steps.map((s) => s.querySelector<HTMLElement>(".fx-step-text"));
  const [cardPanel, resultPanel, messagePanel] = panels;
  let active = -1;
  const setActive = (i: number) => {
    if (i === active) return;
    active = i;
    steps.forEach((s, k) => s.classList.toggle("is-on", k === i));
    const text = texts[i];
    if (text) gsap.fromTo(text.children, { yPercent: 46, filter: "blur(6px)" },
      { yPercent: 0, filter: "blur(0px)", duration: STEP_SWAP_SECONDS, ease: EASE.out, stagger: 0.06, overwrite: true, clearProps: "filter,transform" });
  };
  setActive(0);
  gsap.set([resultPanel, messagePanel].filter(Boolean), { visibility: "hidden" });

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    // on the timeline, not the ScrollTrigger: the timeline runs a little behind the scroll, so after a jump only it ends on the right step
    onUpdate: () => { const t = tl.time(); setActive(t < T.result - 0.15 ? 0 : t < T.message + 0.2 ? 1 : 2); },
    scrollTrigger: { trigger: sec, start: "top top", end: `+=${PIN_SCREENS * 100}%`, pin: true, scrub: 0.6 },
  });
  // the card goes in, the clock turns to face the result, the hands run to the end of the shift
  tl.to(clockState, { punch: 1, duration: 0.7, ease: "power2.in" }, T.punch)
    .to(clockState, { turn: 1, duration: 1.0, ease: "power1.inOut" }, T.punch)
    .to(clockState, { sweep: 1, duration: 1.1, ease: "power2.inOut" }, T.punch + 0.55);
  // the on-screen time card shrinks toward the clock's slot while the 3D card drops in
  if (cardPanel) {
    tl.to(cardPanel, { xPercent: -125, yPercent: -4, scale: 0.12, rotate: -10, duration: 0.7, ease: "power2.in" }, T.punch)
      .set(cardPanel, { visibility: "hidden" }, T.punch + 0.7);
  }
  if (resultPanel) {
    tl.set(resultPanel, { visibility: "visible" }, T.result)
      .fromTo(resultPanel, { xPercent: -110, yPercent: 6, scale: 0.3, rotate: -9, clipPath: "inset(40% 40% 40% 40% round 60px)" },
        { xPercent: 0, yPercent: 0, scale: 1, rotate: 0, clipPath: "inset(0% 0% 0% 0% round 20px)", duration: 0.8, ease: "power3.out" }, T.result)
      .to(resultPanel, { yPercent: -150, rotate: 4, scale: 0.9, duration: 0.7, ease: "power2.in" }, T.message);
  }
  if (messagePanel) {
    tl.set(messagePanel, { visibility: "visible" }, T.message)
      .fromTo(messagePanel, { yPercent: 150, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 0.75, ease: "power3.out" }, T.message + 0.1);
  }
  // step 3: the clock turns back to face you while the message comes up
  tl.to(clockState, { turn: 0.25, duration: 0.8, ease: "power1.inOut" }, T.message);
  tl.to({}, { duration: 0.01 }, T.end);

  const bridge = clockBridge(sec);
  return () => {
    bridge();
    resetClockState();
    sec.classList.remove("is-pinned");
    steps.forEach((s) => s.classList.remove("is-on"));
  };
}

/**
 * The bridge: as the scene scrolls in, the hero's clock travels to its spot in the scene and stays glued there (through
 * the pin and when the scene leaves). Everything is measured live each frame from where things are on screen, so it
 * never drifts after fonts load or the window resizes, it reverses cleanly, and it works whether the live clock is
 * already there or arrives later.
 */
function clockBridge(sec: HTMLElement): () => void {
  const gsap = setupGsap();
  const stage = document.querySelector<HTMLElement>(".fx-hero .clock-stage");
  const slot = sec.querySelector<HTMLElement>("[data-clock-slot]");
  if (!stage || !slot) return () => {};
  const ease = gsap.parseEase("power2.inOut");
  const clamp = gsap.utils.clamp(0, 1);
  const tick = () => {
    const fly = stage.querySelector<HTMLElement>(".clock-fly");
    if (!fly) return;
    const top = (sec.parentElement?.classList.contains("pin-spacer") ? sec.parentElement : sec).getBoundingClientRect().top;
    if (top > window.innerHeight) { gsap.set(fly, { x: 0, y: 0, scale: 1 }); return; }
    const p = ease(clamp(1 - top / window.innerHeight)); // 0 when the scene enters the screen, 1 when it pins
    const s = stage.getBoundingClientRect(); // the stage itself never moves with the bridge
    const t = slot.getBoundingClientRect();
    gsap.set(fly, {
      x: (t.left + t.width / 2 - (s.left + s.width / 2)) * p,
      y: (t.top + t.height / 2 - (s.top + s.height / 2)) * p,
      scale: 1 + (t.height / s.height - 1) * p,
    });
  };
  gsap.ticker.add(tick);
  window.addEventListener(CLOCK_READY_EVENT, tick);
  return () => {
    gsap.ticker.remove(tick);
    window.removeEventListener(CLOCK_READY_EVENT, tick);
    const fly = stage.querySelector<HTMLElement>(".clock-fly");
    if (fly) gsap.set(fly, { clearProps: "transform" });
  };
}

/** (c) Wide screens: the row of app clips pins and slides sideways as you scroll. Phones swipe it (CSS scroll snap). */
export function reelScene(sec: HTMLElement): () => void {
  const gsap = setupGsap();
  const view = sec.querySelector<HTMLElement>("[data-reel-view]");
  const track = sec.querySelector<HTMLElement>("[data-reel-track]");
  if (!view || !track) return () => {};
  sec.classList.add("is-pinned");
  const distance = () => Math.max(0, track.scrollWidth - view.clientWidth);
  const cards = gsap.utils.toArray<HTMLElement>(".fx-card", track);
  gsap.from(cards, { y: 120, rotate: 4, duration: 0.9, ease: EASE.out, stagger: 0.07, clearProps: "transform",
    scrollTrigger: { trigger: sec, start: "top 55%", once: true } });
  const slide = gsap.to(track, { x: () => -distance(), ease: "none",
    scrollTrigger: { trigger: sec, start: "top top", end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true } });
  // Tab key: the row only moves with the page, so scroll the page to where the focused card is on screen.
  const onFocus = (e: FocusEvent) => {
    const card = e.target instanceof HTMLElement && e.target.matches(":focus-visible") ? e.target.closest<HTMLElement>(".fx-card") : null;
    const st = slide.scrollTrigger;
    if (!card || !st) return;
    const shift = card.offsetLeft - track.offsetLeft - (view.clientWidth - card.offsetWidth) / 2;
    window.scrollTo({ top: st.start + gsap.utils.clamp(0, distance(), shift), behavior: "instant" });
  };
  track.addEventListener("focusin", onFocus);
  return () => {
    track.removeEventListener("focusin", onFocus);
    sec.classList.remove("is-pinned");
  };
}

/** (d) The giant pale word behind the closing screen drifts sideways at its own speed. */
export function backgroundWord(): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-bgword]").forEach((el) => {
    const sec = el.closest("section") ?? el;
    gsap.fromTo(el, { xPercent: 8 }, { xPercent: -10, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: 0.6 } });
  });
}

/** Each scene after the hero rises over the last one like a sheet: its rounded top flattens as it reaches the top. */
export function sheetTops(): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-sheet]").forEach((el) => {
    gsap.fromTo(el, { borderRadius: "56px 56px 0px 0px" },
      { borderRadius: "0px 0px 0px 0px", ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top 12%", scrub: 0.4 } });
  });
}

const NAV_AWAY_AFTER = 240; // px scrolled before the capsule may slide away
const NAV_LINE = 60; // px from the top: where the floating capsule sits

/** While a dark scene is under the floating capsule, <html> gets `on-dark` (the capsule turns light and the edge glow
 *  goes away). Create it after the pinned scenes so its start/end include the pin spacing. Returns a cleanup. */
export function darkNav(): () => void {
  const under = new Set<Element>();
  const root = document.documentElement;
  const triggers = Array.from(document.querySelectorAll<HTMLElement>("[data-dark], footer.site")).map((el) =>
    ScrollTrigger.create({
      // a pinned scene sits inside a pin-spacer: measure that, so the trigger lasts for the whole pin
      trigger: el.parentElement?.classList.contains("pin-spacer") ? el.parentElement : el, start: `top ${NAV_LINE}px`, end: `bottom ${NAV_LINE}px`,
      onToggle: (self) => {
        if (self.isActive) under.add(el); else under.delete(el);
        root.classList.toggle("on-dark", under.size > 0);
      },
    }));
  // the capsule slides away while you scroll down and comes back as soon as you scroll up
  const away = ScrollTrigger.create({ start: NAV_AWAY_AFTER, end: "max",
    onUpdate: (self) => root.classList.toggle("nav-away", self.direction === 1),
    onLeaveBack: () => root.classList.remove("nav-away") });
  return () => { triggers.forEach((t) => t.kill()); away.kill(); root.classList.remove("on-dark", "nav-away"); };
}
