"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { animate, motion } from "motion/react";
import { useAnimationFrame } from "@/app/src/hooks/useAnimationFrame";
import { usePrefersReducedMotion } from "@/app/src/hooks/usePrefersReducedMotion";
import { clamp01, damp } from "@/app/src/utils/math";
import data from "@/app/data/projects.json";
import { getProjects, Project, PROJECTS_PATH } from "../../lib/projects";
import StaggerReveal from "../misc/animation/StaggerReveal";
import ProjectLink from "./ProjectLink";
import PageTransitionLink from "./transition/PageTransitionLink";
import { LIQUIFY, useProjectTransition } from "./transition/projectTransition";

/** Only where there's a real hover; on touch the titles are plain links. */
const HOVER = "(hover: hover) and (pointer: fine)";

/** How quickly the preview catches up with where it's heading (per ms); lower trails further behind. */
const FOLLOW = 0.006;

/**
 * The preview rests right of centre (as fractions of the viewport), and drifts only this fraction of
 * the pointer's offset from the screen's centre: a small, slow sway that still answers the mouse.
 */
const ANCHOR = { x: 0.68, y: 0.5 } as const;
const DRIFT = 0.08;

/** The hovered title slides this far left, out of the image's way, as the image opens on the right. */
const SHIFT = "-translate-x-[14vw]";

/**
 * The ripple on the preview, in the same liquify as the flying image: a swell each time it shows a
 * new project, plus a wake from how fast it's moving, both easing back to a crisp, still image.
 */
const RIPPLE = {
  /** Peak displacement, in CSS px. */
  strength: 60,
  /** How fast a swell fades (per ms). */
  decay: 0.004,
  /** Preview speed (px/ms) that ripples it fully; it only drifts, so this is slow. */
  fullSpeed: 0.25,
  /** Tilt per px/ms of horizontal speed, in degrees, and its limit. */
  tilt: 6,
  maxTilt: 1.5,
};

/** The preview opening and closing. */
const SHOW = { duration: 0.45, ease: [0.22, 1, 0.36, 1] } as const;

/** One row: role, title and year. Equal outer columns keep the title centred however long the role is. */
const ROW = "grid grid-cols-[1fr_auto_1fr] items-center gap-6 py-4";

/**
 * The line fits the font's full height (ascent 1.3em + descent 0.2em); the caps have no descent,
 * so the margin trims it and they sit centred between the dividers.
 */
const TITLE =
  "-mb-[0.2em] text-center font-heading text-[clamp(2rem,6vw,6rem)] leading-[1.5] uppercase";

/**
 * Row entry: its divider draws in from the left, the title rises up out of its line, then the role
 * and year fade up. Rows entering together start `row` seconds apart.
 */
const ENTER = {
  row: 0.1,
  line: { duration: 1.1 },
  title: { delay: 0.1, duration: 0.9 },
  meta: { delay: 0.35, y: 12, duration: 0.6 },
  ease: [0.22, 1, 0.36, 1],
} as const;

/**
 * Hides what the entry animates in from the very first paint; only with motion allowed and
 * scripting on, so reduced motion or no JS simply shows the list. As transforms (not Tailwind's
 * `scale` / `translate`), so the animation's inline transform replaces them.
 */
const HIDDEN = [
  "[@media(prefers-reduced-motion:no-preference)_and_(scripting:enabled)]:[&_[data-reveal=line]]:[transform:scaleX(0)]",
  "[@media(prefers-reduced-motion:no-preference)_and_(scripting:enabled)]:[&_[data-reveal=title]]:[transform:translateY(110%)]",
  "[@media(prefers-reduced-motion:no-preference)_and_(scripting:enabled)]:[&_[data-reveal=meta]]:opacity-0",
].join(" ");

const revealRows = (rows: Element[]) =>
  rows.forEach((row, i) => {
    const delay = i * ENTER.row;
    const { ease, line, title, meta } = ENTER;
    animate(
      row.querySelectorAll('[data-reveal="line"]'),
      { scaleX: [0, 1] },
      { duration: line.duration, ease, delay },
    );
    animate(
      row.querySelectorAll('[data-reveal="title"]'),
      { y: ["110%", "0%"] },
      { duration: title.duration, ease, delay: delay + title.delay },
    );
    animate(
      row.querySelectorAll('[data-reveal="meta"]'),
      { opacity: [0, 1], y: [meta.y, 0] },
      { duration: meta.duration, ease, delay: delay + meta.delay },
    );
  });

/**
 * When a project is opened, the entry in reverse instead of the page fade: the titles rise up out of
 * their lines, the dividers draw back to the left and the role and year fade. Only the rows in view
 * animate, starting `row` seconds apart, and all of it fits in the page's leave.
 */
const EXIT = {
  row: 0.04,
  /** Latest start for a row, so the last one still finishes before the page changes. */
  maxDelay: 0.12,
  duration: 0.38,
  ease: [0.64, 0, 0.78, 0],
} as const;

const inView = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight;
};

/** A row divider, drawn in by the entry. */
const LINE =
  "pointer-events-none absolute inset-x-0 h-px origin-left bg-text/10";

type ProjectHoverListProps = {
  /** Defaults to every project. */
  projects?: Project[];
  title?: string;
  /** Show a link to /projects below the list. */
  seeAll?: boolean;
};

/**
 * The projects as a list of large titles. Hovering one slides it left and opens its image on the
 * right, swaying a little toward the pointer and rippling like liquid: a swell as it switches
 * project, a wake as it moves. Clicking flies that same image to the project, as from the showcase.
 */
export default function ProjectHoverList({
  projects = getProjects(),
  title,
  seeAll = false,
}: ProjectHoverListProps) {
  const filterId = `hover-liquify-${useId().replace(/:/g, "")}`;
  const previewRef = useRef<HTMLDivElement>(null);
  /** The preview's frame, whose on-screen shape masks the titles' copy. */
  const frameRef = useRef<HTMLDivElement>(null);
  /** The titles' copy above the preview, clipped to the image. */
  const copyRef = useRef<HTMLDivElement>(null);
  const turbulenceRef = useRef<SVGFETurbulenceElement>(null);
  const displacementRef = useRef<SVGFEDisplacementMapElement>(null);
  const reduceMotion = usePrefersReducedMotion();

  const listRef = useRef<HTMLDivElement>(null);
  const [canHover, setCanHover] = useState(false);
  /** The hovered project, or null once the pointer leaves the list. */
  const [active, setActive] = useState<string | null>(null);
  /** The project the preview shows; kept while it closes, so it doesn't go blank. */
  const [shown, setShown] = useState<string | null>(null);

  // Where the preview is heading, where it is, and the ripple's swell
  const motionState = useRef({ tx: 0, ty: 0, x: 0, y: 0, swell: 0, time: 0 });

  useEffect(() => {
    const query = window.matchMedia(HOVER);
    const update = () => setCanHover(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // The preview sways from its resting place toward the pointer, wherever it is on the page
  useEffect(() => {
    const s = motionState.current;
    s.tx = s.x = window.innerWidth * ANCHOR.x;
    s.ty = s.y = window.innerHeight * ANCHOR.y;
    const onPointerMove = (event: PointerEvent) => {
      const { innerWidth: width, innerHeight: height } = window;
      s.tx = width * ANCHOR.x + (event.clientX - width / 2) * DRIFT;
      s.ty = height * ANCHOR.y + (event.clientY - height / 2) * DRIFT;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  const hover = (slug: string) => {
    if (!canHover || slug === active) return;
    const s = motionState.current;
    // A new project swells; opening from closed starts where it's heading, not where it closed
    s.swell = 1;
    if (!active) {
      s.x = s.tx;
      s.y = s.ty;
    }
    setActive(slug);
    setShown(slug);
  };

  // A flight starting from this list's preview: keep the list out of the page fade
  // (`data-page-keep`, see PageFade) and play its exit instead. Runs in the click itself, before the
  // page re-renders as leaving, so the list is already kept when the fade starts.
  useEffect(
    () =>
      useProjectTransition.subscribe(({ flight }, prev) => {
        const list = listRef.current;
        if (!flight || flight.to || flight.id === prev.flight?.id || !list)
          return;
        // Every project has an image here, so tell this list's flight by where it starts
        const source = previewRef.current?.querySelector(
          `[data-project-image="${CSS.escape(flight.slug)}"]`,
        );
        const box = source?.getBoundingClientRect();
        if (
          !box ||
          box.top !== flight.from.top ||
          box.left !== flight.from.left
        )
          return;

        list.setAttribute("data-page-keep", "");
        const { duration, ease } = EXIT;
        Array.from(list.querySelectorAll("[data-row]"))
          .filter(inView)
          .forEach((row, i) => {
            const delay = Math.min(i * EXIT.row, EXIT.maxDelay);
            const options = { duration, ease, delay };
            animate(
              row.querySelectorAll('[data-reveal="title"]'),
              { y: "-110%" },
              options,
            );
            animate(
              row.querySelectorAll('[data-reveal="line"]'),
              { scaleX: 0 },
              options,
            );
            animate(
              row.querySelectorAll('[data-reveal="meta"]'),
              { opacity: 0 },
              options,
            );
            // Its copy above the preview rises out with it
            const copy = list.querySelector(
              `[data-title-copy="${CSS.escape((row as HTMLElement).dataset.row ?? "")}"]`,
            );
            if (copy) animate(copy, { y: "-110%" }, options);
          });
      }),
    [],
  );

  /**
   * Clips the titles' copy to the image's exact shape on screen, so the hovered title switches colour
   * right at the image's edges. The frame is tilted and
   * scaling as it opens, so its size is recovered from its bounding box and the tilt.
   */
  const maskCopy = (angle: number) => {
    const frame = frameRef.current;
    const copy = copyRef.current;
    if (!frame || !copy) return;
    const box = frame.getBoundingClientRect();
    const origin = copy.getBoundingClientRect();
    const theta = (angle * Math.PI) / 180;
    const cos = Math.cos(theta);
    const sin = Math.abs(Math.sin(theta));
    const det = cos * cos - sin * sin || 1;
    const halfW = (box.width * cos - box.height * sin) / det / 2;
    const halfH = (box.height * cos - box.width * sin) / det / 2;
    const cx = box.left + box.width / 2 - origin.left;
    const cy = box.top + box.height / 2 - origin.top;
    const corners = [
      [-halfW, -halfH],
      [halfW, -halfH],
      [halfW, halfH],
      [-halfW, halfH],
    ].map(([x, y]) => {
      const px = cx + x * Math.cos(theta) - y * Math.sin(theta);
      const py = cy + x * Math.sin(theta) + y * Math.cos(theta);
      return `${px}px ${py}px`;
    });
    copy.style.clipPath = `polygon(${corners.join(", ")})`;
  };

  useAnimationFrame(
    (dt) => {
      const preview = previewRef.current;
      const frame = frameRef.current;
      if (!preview || !frame) return;
      const s = motionState.current;

      const px = s.x;
      const py = s.y;
      s.x = damp(s.x, s.tx, FOLLOW, dt);
      s.y = damp(s.y, s.ty, FOLLOW, dt);
      s.swell *= Math.exp(-RIPPLE.decay * dt);
      s.time += dt / 1000;

      const vx = dt ? (s.x - px) / dt : 0;
      const speed = dt ? Math.hypot(s.x - px, s.y - py) / dt : 0;
      const tilt = Math.max(
        -RIPPLE.maxTilt,
        Math.min(RIPPLE.maxTilt, vx * RIPPLE.tilt),
      );
      const angle = reduceMotion ? 0 : tilt;
      preview.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) translate(-50%, -50%) rotate(${angle}deg)`;
      maskCopy(angle);

      const amount = reduceMotion
        ? 0
        : clamp01(Math.max(s.swell, speed / RIPPLE.fullSpeed));
      // Only attached while it ripples: even at zero, the filter re-rasterizes and softens the image.
      if (amount <= 0.01) {
        frame.style.filter = "";
        return;
      }

      const [fx, fy] = LIQUIFY.frequency;
      const { flow } = LIQUIFY;
      turbulenceRef.current?.setAttribute(
        "baseFrequency",
        `${fx * (1 + flow * Math.sin(s.time * 3.1))} ${fy * (1 + flow * Math.cos(s.time * 2.3))}`,
      );
      const displacement = amount * RIPPLE.strength;
      displacementRef.current?.setAttribute("scale", String(displacement));

      // On the frame, after its clip: the image and the frame's edges and corners ripple as one.
      frame.style.filter = `url(#${filterId})`;
    },
    canHover && shown !== null,
  );

  return (
    // The flight on click starts from this list's preview, not another image of the same project.
    // Positioned, so it stacks above the sticky hero the page scrolls over (as the showcase does).
    <section
      data-transition-scope
      className="relative container flex w-full flex-col gap-6 py-16"
    >
      <div className="flex items-center justify-between text-xs font-bold uppercase">
        {title && <h2>{title}</h2>}
        <span>({projects.length})</span>
      </div>

      <div
        ref={listRef}
        className="relative"
        onPointerLeave={() => setActive(null)}
      >
        <StaggerReveal as="ul" reveal={revealRows} hidden={HIDDEN}>
          {projects.map((project, i) => (
            <li key={project.slug} data-row={project.slug} className="relative">
              {i === 0 && (
                <span data-reveal="line" className={`${LINE} top-0`} />
              )}
              <ProjectLink
                project={project}
                data-cursor="liquid"
                data-cursor-label="View"
                onPointerEnter={() => hover(project.slug)}
                onFocus={() => hover(project.slug)}
                onBlur={() => setActive(null)}
                className={`${ROW} transition-opacity duration-300 ${
                  active && active !== project.slug ? "opacity-30" : ""
                }`}
              >
                <span
                  data-reveal="meta"
                  className="text-xs text-text-light uppercase max-md:invisible"
                >
                  {project.role}
                </span>
                {/* Clipped to its line, so the title rises up out of it on entry */}
                <h3
                  className={`${TITLE} overflow-hidden transition-[translate] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    active === project.slug ? SHIFT : ""
                  }`}
                >
                  <span data-reveal="title" className="inline-block">
                    {project.title}
                  </span>
                </h3>
                <span
                  data-reveal="meta"
                  className="text-right text-xs text-text-light tabular-nums"
                >
                  {project.year}
                </span>
              </ProjectLink>
              <span data-reveal="line" className={`${LINE} bottom-0`} />
            </li>
          ))}
        </StaggerReveal>

        {/* The active title again, laid exactly over its row but above the preview (z-40) and
            clipped to it (see `maskCopy`): over the image it's white (inverting the image in dark
            mode, so it reads on any photo, as the hero title does), and past its edges the real
            title shows through in its own colour. It fades rather than changing layer,
            so it never snaps in front of or behind the image as it moves. Above the flying copy too
            (z-50), so it stays in front while it rises out as the image flies, and under the header
            (z-60). */}
        <div
          ref={copyRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-55"
        >
          {projects.map((project) => (
            <div key={project.slug} className={ROW}>
              <span />
              <p
                // Slides with its row's title, so the two stay exactly on top of each other
                className={`${TITLE} overflow-hidden text-white mix-blend-difference light:mix-blend-normal transition-[opacity,translate] ease-[cubic-bezier(0.22,1,0.36,1)] [transition-duration:300ms,700ms] ${
                  active === project.slug ? `opacity-100 ${SHIFT}` : "opacity-0"
                }`}
              >
                <span data-title-copy={project.slug} className="inline-block">
                  {project.title}
                </span>
              </p>
              <span />
            </div>
          ))}
        </div>
      </div>

      {seeAll && (
        <PageTransitionLink
          href={PROJECTS_PATH}
          className="flex items-center justify-center pt-2 text-xs font-bold uppercase gap-2"
        >
          <span>{data.seeAllLabel}</span>
          <span>→</span>
        </PageTransitionLink>
      )}

      <svg
        aria-hidden
        className="pointer-events-none fixed size-0"
        focusable="false"
      >
        <filter
          id={filterId}
          x="-10%"
          y="-10%"
          width="120%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            ref={turbulenceRef}
            type="fractalNoise"
            baseFrequency={LIQUIFY.frequency.join(" ")}
            numOctaves={2}
            result="noise"
          />
          <feDisplacementMap
            ref={displacementRef}
            in="SourceGraphic"
            in2="noise"
            scale={0}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>

      {/* Positioned every frame; opens and closes on its own layer so the two never fight */}
      {canHover && (
        <div
          ref={previewRef}
          aria-hidden
          className="pointer-events-none fixed top-0 left-0 z-40"
        >
          <motion.div
            ref={frameRef}
            // Most of the right half, as large as fits at 4:3 in both directions
            className="relative aspect-4/3 w-[min(48vw,calc(75svh*4/3))] overflow-hidden rounded-sm"
            initial={false}
            animate={
              active ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.85 }
            }
            transition={SHOW}
            onAnimationComplete={() => !active && setShown(null)}
          >
            {projects.map((project) => (
              // Each image is a flight source; only the shown one is visible to start from
              <div
                key={project.slug}
                data-project-image={project.slug}
                className={`absolute inset-0 overflow-hidden rounded-sm ${
                  shown === project.slug ? "opacity-100" : "opacity-0"
                }`}
              >
                <Image
                  src={project.image.src}
                  alt=""
                  fill
                  sizes="48vw"
                  className="object-cover"
                />
              </div>
            ))}
          </motion.div>
        </div>
      )}
    </section>
  );
}
