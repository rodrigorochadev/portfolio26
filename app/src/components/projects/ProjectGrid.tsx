"use client";

import { PropsWithChildren, useEffect, useId, useState } from "react";
import { animate } from "motion/react";
import StaggerReveal from "../misc/animation/StaggerReveal";
import { cn } from "@/app/src/utils";
import { currentFlightId, useProjectTransition } from "./transition/projectTransition";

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
 * Card exit when a card is opened, the entry in reverse: the other cards' images collapse back
 * down to their bottom edge and zoom out a little, and every card's title, year and description
 * sink out one after another. The opened card's image stays: the flying copy covers it. Only the
 * cards in view animate, starting `card` seconds apart, and all of it fits in the page's leave.
 */
const EXIT = {
  card: 0.05,
  /** Latest start for a card, so the last one still finishes before the page changes. */
  maxDelay: 0.1,
  image: { duration: 0.4, zoom: 1.15 },
  text: { stagger: 0.05, y: 16, duration: 0.3 },
  ease: [0.64, 0, 0.78, 0],
} as const;

const inView = (element: Element) => {
  const { top, right, bottom, left } = element.getBoundingClientRect();
  return bottom > 0 && right > 0 && top < window.innerHeight && left < window.innerWidth;
};

const exitCards = (grid: HTMLElement, openedSlug: string) => {
  const opened = `[data-project-image="${CSS.escape(openedSlug)}"]`;
  const { ease } = EXIT;

  Array.from(grid.children)
    .filter(inView)
    .forEach((card, i) => {
      const delay = Math.min(i * EXIT.card, EXIT.maxDelay);
      const image = card.querySelector('[data-reveal="image"]');

      if (image && !image.querySelector(opened)) {
        const { duration, zoom } = EXIT.image;
        animate(image, { clipPath: [OPEN, CLIPPED] }, { duration, ease, delay });
        const img = image.querySelector("img");
        if (img) animate(img, { scale: zoom }, { duration, ease, delay });
      }
      card.querySelectorAll('[data-reveal="text"]').forEach((text, j) => {
        const { stagger, y, duration } = EXIT.text;
        animate(text, { opacity: 0, y }, { duration, ease, delay: delay + j * stagger });
      });
    });
};

/** Stacked on small screens either way; from `md` up, a two-column grid or a single row. */
const LAYOUT = {
  grid: "md:grid-cols-2",
  // Sized by the viewport height too, so a card (4:3 image plus its text) always fits the frame
  row: "md:flex md:w-max md:*:w-[min(60vw,calc((100svh-14rem)*4/3))] md:*:flex-none",
};

type ProjectGridProps = PropsWithChildren<{
  layout?: keyof typeof LAYOUT;
}>;

/**
 * The project grid, with a staggered card entry and exit. The entry is skipped when the page is a
 * flight's destination: the landing image measures its card, so the card must already be in
 * place, and the page fade covers the entry. The exit plays when one of its cards is opened; the
 * grid is then kept out of the page fade (`data-page-keep`, see PageFade) so it can.
 */
export default function ProjectGrid({ layout = "grid", children }: ProjectGridProps) {
  const id = useId();
  // Always true on the server and on a fresh load, so it never affects hydration.
  const [staggerIn] = useState(() => currentFlightId() === null);

  // A flight starting from one of this grid's cards. Runs in the click itself, before the page
  // re-renders as leaving, so the grid is already kept out of the fade when it starts.
  useEffect(
    () =>
      useProjectTransition.subscribe(({ flight }, prev) => {
        if (!flight || flight.to || flight.id === prev.flight?.id) return;
        const grid = document.getElementById(id);
        if (!grid?.querySelector(`[data-project-image="${CSS.escape(flight.slug)}"]`)) return;
        grid.setAttribute("data-page-keep", "");
        exitCards(grid, flight.slug);
      }),
    [id],
  );

  return (
    <StaggerReveal
      id={id}
      enabled={staggerIn}
      reveal={revealCards}
      hidden={HIDDEN}
      className={cn("project-grid grid grid-cols-1 gap-x-4 gap-y-10", LAYOUT[layout])}
    >
      {children}
    </StaggerReveal>
  );
}
