"use client";

import { PropsWithChildren, useState } from "react";
import { animate } from "motion/react";
import StaggerReveal from "../misc/animation/StaggerReveal";
import { currentFlightId } from "./transition/projectTransition";

/**
 * Card entry: the image grows up from its bottom edge (an unmasking, so it never stretches) while
 * settling from a slight zoom, then the title, year and description rise in one after another.
 * Cards entering together start `card` seconds apart.
 */
const ENTER = {
  card: 0.12,
  image: { duration: 1.1, zoom: 1.15 },
  text: { delay: 0.35, stagger: 0.08, y: 16, duration: 0.7 },
  ease: [0.22, 1, 0.36, 1],
} as const;

const CLIPPED = "inset(100% 0% 0% 0%)";
const OPEN = "inset(0% 0% 0% 0%)";

/**
 * Hides what the entry animates in from the very first paint; only with motion allowed and
 * scripting on, so reduced motion or no JS simply shows the cards.
 */
const HIDDEN = [
  "[@media(prefers-reduced-motion:no-preference)_and_(scripting:enabled)]:[&_[data-reveal=image]]:[clip-path:inset(100%_0%_0%_0%)]",
  "[@media(prefers-reduced-motion:no-preference)_and_(scripting:enabled)]:[&_[data-reveal=text]]:opacity-0",
].join(" ");

const revealCards = (cards: Element[]) =>
  cards.forEach((card, i) => {
    const delay = i * ENTER.card;
    const image = card.querySelector('[data-reveal="image"]');
    const texts = card.querySelectorAll('[data-reveal="text"]');
    const { ease } = ENTER;

    if (image) {
      const { duration, zoom } = ENTER.image;
      animate(image, { clipPath: [CLIPPED, OPEN] }, { duration, ease, delay });
      const img = image.querySelector("img");
      if (img) animate(img, { scale: [zoom, 1] }, { duration, ease, delay });
    }
    texts.forEach((text, j) => {
      const { delay: after, stagger, y, duration } = ENTER.text;
      animate(
        text,
        { opacity: [0, 1], y: [y, 0] },
        { duration, ease, delay: delay + after + j * stagger },
      );
    });
  });

/**
 * The project grid, with a staggered card entry. Skipped when the page is a flight's destination:
 * the landing image measures its card, so the card must already be in place, and the page fade
 * covers the entry.
 */
export default function ProjectGrid({ children }: PropsWithChildren) {
  // Always true on the server and on a fresh load, so it never affects hydration.
  const [staggerIn] = useState(() => currentFlightId() === null);

  return (
    <StaggerReveal
      enabled={staggerIn}
      reveal={revealCards}
      hidden={HIDDEN}
      className="project-grid grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-10"
    >
      {children}
    </StaggerReveal>
  );
}
