"use client";

import { useEffect, useRef, useState } from "react";
import { animate, stagger } from "motion/react";
import { useIntro } from "@/app/src/store/intro";
import data from "@/app/data/intro.json";
import { cn } from "@/app/src/utils";

const TIMING = {
  /** The counter's run from 0 to 100 (s). */
  count: 2.4,
  /** Longest the screen waits for the background (ms); past it (slow GPU, no WebGL) it lifts anyway. */
  maxWait: 2000,
  /** The screen wiping up off the page (s). */
  exit: 1.3,
  /**
   * How far the backing layer trails the screen: its wipe is the screen's progress to this power, so
   * it lags behind the whole way and catches up as both finish.
   */
  backLag: 2,
  ease: [0.76, 0, 0.24, 1],
} as const;

/**
 * The count runs like a real load, surging and slowing a few times, but on one smooth curve: its
 * speed swells and dips like a sine wave and never quite stops. `surges` is how many slowdowns,
 * `dip` how much each one slows it (0 none, 1 a full stop).
 */
const COUNT = { surges: 3, dip: 0.75 } as const;

/** Count progress (0–1) at time `t` (0–1): a gentle ease out with the surges layered on. */
const countCurve = (t: number) => {
  const w = 2 * Math.PI * COUNT.surges;
  return easeOutQuad(t - (COUNT.dip * Math.sin(w * t)) / w);
};

const easeOutQuad = (t: number) => 1 - (1 - t) ** 2;

/** The subtitle and counter rising into their lines at the start, and up out of them at the end. */
const LINES = {
  enter: 0.9,
  enterEase: [0.22, 1, 0.36, 1],
  exit: 0.6,
  /** Into the lines' exit, when the screen starts its wipe, so the two overlap. */
  wipeDelay: 0.35,
  stagger: 0.1,
} as const;

/** Lines start below their clip, so they're hidden from the first paint until they rise in. */
const LINE_HIDDEN = "inline-block [transform:translateY(110%)]";

/** Resolves once the background has drawn its first frame, or after `TIMING.maxWait`. */
const backgroundReady = () =>
  new Promise<void>((resolve) => {
    if (useIntro.getState().backgroundReady) return resolve();
    const timeout = setTimeout(done, TIMING.maxWait);
    const unsubscribe = useIntro.subscribe((s) => s.backgroundReady && done());
    function done() {
      clearTimeout(timeout);
      unsubscribe();
      resolve();
    }
  });

/**
 * A full-screen intro on every load: the name and a 0–100 counter, then it wipes up and the
 * page's entrance (hero title, header) plays underneath. Rendered on the server so it covers the
 * page from the first paint; with reduced motion or no JS it never shows.
 */
export default function IntroScreen() {
  const ref = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const el = ref.current;
    const back = backRef.current;
    if (!el || !back) return;
    // Hidden in CSS (`motion-reduce:hidden`); just let the page show.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      useIntro.getState().start();
      return;
    }

    let cancelled = false;
    const lines = el.querySelectorAll<HTMLElement>("[data-intro-line]");
    const enter = animate(
      lines,
      { y: ["110%", "0%"] },
      {
        duration: LINES.enter,
        ease: LINES.enterEase,
        delay: stagger(LINES.stagger),
      },
    );
    const count = animate(0, 1, {
      duration: TIMING.count,
      ease: "linear",
      onUpdate: (t) => {
        const v = Math.round(countCurve(t) * 100);
        if (countRef.current)
          countRef.current.textContent = String(v).padStart(3, "0");
      },
    });
    let linesExit: ReturnType<typeof animate> | undefined;
    let exit: ReturnType<typeof animate> | undefined;

    Promise.all([count.finished, backgroundReady()]).then(() => {
      if (cancelled) return;
      linesExit = animate(
        lines,
        { y: "-110%" },
        {
          duration: LINES.exit,
          ease: TIMING.ease,
          delay: stagger(LINES.stagger),
        },
      );
      // Both layers wipe up from the bottom off one progress, the backing layer trailing, so a band
      // of it shows below the screen's edge until they finish together.
      exit = animate(0, 1, {
        duration: TIMING.exit,
        delay: LINES.wipeDelay,
        ease: TIMING.ease,
        onPlay: () => useIntro.getState().start(),
        onUpdate: (p) => {
          el.style.clipPath = `inset(0 0 ${p * 100}% 0)`;
          back.style.clipPath = `inset(0 0 ${p ** TIMING.backLag * 100}% 0)`;
        },
      });
      exit.finished.then(() => !cancelled && setGone(true));
    });

    return () => {
      cancelled = true;
      enter.stop();
      count.stop();
      linesExit?.stop();
      exit?.stop();
    };
  }, []);

  if (gone) return null;

  return (
    <div
      aria-hidden
      className="fixed inset-0 z-70 motion-reduce:hidden [@media(scripting:none)]:hidden"
    >
      {/* The backing layer, revealed as the screen wipes off it. The text color, so it contrasts
          with the screen in either theme (white in dark mode). */}
      <div ref={backRef} className="absolute inset-0 bg-text" />
      <div ref={ref} className="absolute inset-0 bg-background text-text">
        <div className="container flex h-full flex-col justify-between pt-3 pb-3">
          <p className="text-xs font-bold uppercase">{data.intro?.title}</p>
          <div className="flex items-end justify-between gap-4">
            <p className="overflow-hidden text-xs font-light text-text-light lowercase">
              <span data-intro-line className={LINE_HIDDEN}>
                {data.intro?.subtitle}
              </span>
            </p>
            {/* Clips the counter to its line so it rises from below it. The line is the font's full
                glyph height (ascent 1.3em + descent 0.2em) so the clip never cuts the digits; the
                margins give the space back, keeping the old `leading-none` box. */}
            <span className="hero-title font-heading my-[-0.25em] overflow-hidden leading-[1.5]">
              <span
                ref={countRef}
                data-intro-line
                className={cn("tabular-nums", LINE_HIDDEN)}
              >
                000
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
