"use client";

import { useLayoutEffect, useRef } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { cn } from "@/app/src/utils";
import { clamp01 } from "@/app/src/utils/math";
import { usePrefersReducedMotion } from "@/app/src/hooks/usePrefersReducedMotion";
import TitleAnimation, {
  TRANSPARENT,
} from "../misc/titleAnimation/TitleAnimation";

import data from "@/app/data/hero.json";
import { useIntroReady } from "@/app/src/store/intro";

/** How far the hero shrinks by the time the next section fully covers it. */
const SCROLL_SCALE = 0.9;

export default function Hero() {
  const heroRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  // On the first load, rise in as the intro screen lifts.
  const ready = useIntroReady();
  const prefersReducedMotion = usePrefersReducedMotion();

  // Shrink over the first screen of scroll, while the next section slides up over it.
  const { scrollY } = useScroll();
  // Also computed during the server render, where there's no window and nothing has scrolled yet.
  const scale = useTransform(scrollY, (y) =>
    prefersReducedMotion || typeof window === "undefined"
      ? 1
      : 1 - (1 - SCROLL_SCALE) * clamp01(y / window.innerHeight),
  );

  // The title and description scale separately (a transform on a shared parent would isolate the
  // title's difference blend from the background), so point both origins at one pivot, the hero's
  // bottom centre, and they shrink together as one block.
  //
  // The next section has no background of its own, so the page's gradient runs on unbroken. To read
  // as passing in front, it cuts the hero off at its top edge: each part is clipped below the line
  // where that edge sits, which is `scrollY` up from the hero's bottom.
  const clipLayout = useRef<{ part: HTMLElement; top: number; height: number; originY: number }[]>([]);
  const clip = () => {
    const hero = heroRef.current;
    if (!hero) return;
    const s = scale.get();
    // The section's top edge, in the hero's (unscaled) coordinates.
    const edge = hero.offsetHeight - scrollY.get();
    for (const { part, top, height, originY } of clipLayout.current) {
      // Map the edge into the part's own coordinates, undoing its scale about its origin.
      const local = originY + (edge - top - originY) / s;
      const cut = Math.min(height, Math.max(0, height - local));
      part.style.clipPath = cut > 0 ? `inset(0 0 ${cut}px 0)` : "";
    }
  };
  useMotionValueEvent(scrollY, "change", clip);

  useLayoutEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const parts = [titleRef.current, descriptionRef.current].filter((p) => p !== null);
    const place = () => {
      clipLayout.current = parts.map((part) => {
        // offsetLeft/Top ignore transforms and are relative to the (sticky, so positioned) hero.
        const x = hero.offsetWidth / 2 - part.offsetLeft;
        const y = hero.offsetHeight - part.offsetTop;
        part.style.transformOrigin = `${x}px ${y}px`;
        return { part, top: part.offsetTop, height: part.offsetHeight, originY: y };
      });
      clip();
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(hero);
    return () => observer.disconnect();
    // `clip` only reads refs and motion values, so the first one is as good as any.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    // Pinned just under the header (28px tall) so the sections after it scroll up over it.
    <div
      ref={heroRef}
      className="container sticky top-7 h-[calc(100dvh-28px)] w-full flex flex-col justify-end md:flex-row md:items-end md:justify-between pb-3 gap-2"
    >
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-4">
          {/* Difference only works with white text (it inverts what's behind); black text in light
              mode would just take the background's color, so it's plain there. */}
          <motion.div
            ref={titleRef}
            style={{ scale }}
            className="mix-blend-difference light:mix-blend-normal"
          >
            <TitleAnimation
              label={data.title?.label ?? ""}
              fadeIn={descriptionRef}
              ready={ready}
              className={cn(
                "hero-title font-heading max-w-xl",
                data.title?.settings.uppercase && "uppercase",
              )}
            />
          </motion.div>
          <motion.p
            ref={descriptionRef}
            style={{ scale }}
            className={cn("text-text-light max-w-lg", TRANSPARENT)}
          >
            {data.subtitle}
          </motion.p>
        </div>
      </div>
    </div>
  );
}
