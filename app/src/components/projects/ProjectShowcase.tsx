"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { animate, AnimatePresence, motion, MotionStyle, useTransform } from "motion/react";
import { useScrollIntensity } from "@/app/src/hooks/useScrollIntensity";
import data from "@/app/data/projects.json";
import { getProjects, Project, PROJECTS_PATH } from "../../lib/projects";
import ProjectLink from "./ProjectLink";
import ProjectImageTarget from "./transition/ProjectImageTarget";
import PageTransitionLink from "./transition/PageTransitionLink";
import { useProjectTransition } from "./transition/projectTransition";

/** The showcase from `md` up; below it the projects just stack and scroll normally. */
const SHOWCASE = "(min-width: 48rem)";
/** Page scroll per project, as a fraction of the viewport height. */
const STEP = 1;
/**
 * How much an image is zoomed in while it's a project away from its place in the window; it eases
 * back to 1 as it settles in, so sliding into place reads as a subtle zoom out.
 */
const SETTLE_ZOOM = 0.08;

/**
 * The titles swell in weight the harder the page is scrolled, like the hero title: from a light
 * rest up to the axis max (Kamino's `wght` axis is 1–1000; the hero rests at 100).
 */
const TITLE_WEIGHT = { rest: 300, peak: 1000 } as const;

/**
 * When a project is opened, the titles rise up out of their line (instead of fading with the
 * page), finishing within the page's leave.
 */
const TITLE_EXIT = { duration: 0.45, ease: [0.64, 0, 0.78, 0] } as const;

/** Room for the fixed header when a hash link lands on a stacked project (as `scroll-mt-16`). */
const ANCHOR_OFFSET = 64;

/**
 * The frame is a 12-column grid (no gutters, as fractions of its width). The window the images pass
 * through spans columns 5–12, out to the frame's right edge, from the title line down to the bottom.
 * Titles sit above it and light up while they're over it.
 */
const WINDOW = "md:left-4/12 md:w-8/12";
/** The active project's description, in the columns left of the window: 1–4. */
const DESCRIPTION = "md:w-[calc(4/12*100%-2rem)]";
const WINDOW_TOP = "md:top-[38%]";

/**
 * The active project's title, held at the window's left edge, rising out of its line as the next
 * one rises in: up when scrolling forward, down when scrolling back.
 */
const TITLE_SWAP = {
  variants: {
    enter: (direction: number) => ({ y: `${direction * 110}%` }),
    center: { y: 0 },
    exit: (direction: number) => ({ y: `${direction * -110}%` }),
  },
  initial: "enter",
  animate: "center",
  exit: "exit",
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
} as const;

/** The active project's text swapping in as the window changes project. */
const SWAP = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
} as const;

type ProjectShowcaseProps = {
  projects: Project[];
  title?: string;
  /** Show a link to /projects: bottom left of the frame, or below the stack on small screens. */
  seeAll?: boolean;
};

/**
 * Pins while the page scrolls past and slides the projects through a fixed window: each image
 * slides out to the left as the next one comes in from the right, while the active project's title
 * holds above it, lit over the window and dim outside it, and swaps as the project changes. The transforms are written in the scroll
 * event itself, so the image transition landing on a project sees it already in place.
 */
export default function ProjectShowcase({ projects, title, seeAll = false }: ProjectShowcaseProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const titlesRef = useRef<HTMLDivElement>(null);
  const markerRefs = useRef<HTMLSpanElement[]>([]);
  // Which way the window last moved, so the titles swap in the scroll's direction
  const [{ active, direction }, setActive] = useState({ active: 0, direction: 1 });
  const current = projects[active];

  // Scroll intensity -> extra weight on the titles, as on the hero
  const scrollIntensity = useScrollIntensity(frameRef);
  const scrollBoost = useTransform(
    scrollIntensity,
    (i) => i * (TITLE_WEIGHT.peak - TITLE_WEIGHT.rest),
  );

  // A flight starting from one of the images: keep the titles out of the page fade
  // (`data-page-keep`, see PageFade) and raise them out of their line instead. Runs in the click
  // itself, before the page re-renders as leaving, so they're already kept when the fade starts.
  useEffect(
    () =>
      useProjectTransition.subscribe(({ flight }, prev) => {
        const section = sectionRef.current;
        const titles = titlesRef.current;
        if (!flight || flight.to || flight.id === prev.flight?.id || !section || !titles) return;
        if (!section.querySelector(`[data-project-image="${CSS.escape(flight.slug)}"]`)) return;
        titles.setAttribute("data-page-keep", "");
        animate(titles.querySelectorAll("[data-title-text]"), { y: "-110%" }, TITLE_EXIT);
      }),
    [],
  );

  // Layout effect: markers must be in place before Next scrolls to a #hash on arrival
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const frame = frameRef.current;
    const win = windowRef.current;
    if (!section || !frame || !win) return;

    const query = window.matchMedia(SHOWCASE);
    const strip = win.querySelector<HTMLElement>("[data-showcase-strip]");
    // Each project's image, zoomed by how far it is from its place
    const images = Array.from(win.querySelectorAll<HTMLElement>("[data-anchor]"), (item) =>
      item.querySelector("img"),
    );
    let step = 0;
    let width = 0;

    const update = () => {
      if (!step) {
        if (strip) strip.style.transform = "";
        for (const img of images) if (img) img.style.scale = "";
        return;
      }
      const range = step * (projects.length - 1);
      const scrolled = Math.min(Math.max(-section.getBoundingClientRect().top, 0), range);
      const progress = scrolled / step;
      if (strip) strip.style.transform = `translate3d(${-progress * width}px, 0, 0)`;
      images.forEach((img, i) => {
        // Smoothstep, so the zoom eases off gently as the image comes to rest
        const d = Math.min(Math.abs(progress - i), 1);
        if (img) img.style.scale = String(1 + SETTLE_ZOOM * d * d * (3 - 2 * d));
      });
      const next = Math.round(progress);
      setActive((prev) =>
        next === prev.active ? prev : { active: next, direction: next > prev.active ? 1 : -1 },
      );
    };

    const measure = () => {
      const showcase = query.matches;
      step = showcase ? window.innerHeight * STEP : 0;
      // Unrounded: the strip moves a multiple of it, so a rounded width drifts further each project.
      width = win.getBoundingClientRect().width;
      section.style.height = showcase
        ? `${frame.offsetHeight + step * (projects.length - 1)}px`
        : "";

      const sectionTop = section.getBoundingClientRect().top;
      markerRefs.current.forEach((marker, i) => {
        const item = win.querySelector<HTMLElement>(`[data-anchor="${CSS.escape(projects[i].slug)}"]`);
        const top = showcase
          ? i * step
          : (item?.getBoundingClientRect().top ?? sectionTop) - sectionTop - ANCHOR_OFFSET;
        marker.style.top = `${Math.max(0, top)}px`;
      });
      update();
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(frame);
    query.addEventListener("change", measure);
    window.addEventListener("scroll", update, { passive: true });

    return () => {
      resizeObserver.disconnect();
      query.removeEventListener("change", measure);
      window.removeEventListener("scroll", update);
      section.style.height = "";
      if (strip) strip.style.transform = "";
      for (const img of images) if (img) img.style.scale = "";
    };
  }, [projects]);

  const titles = (
    // Clips the title to its line so it rises out of it on a swap or when a project is opened. The
    // line is the font's full glyph height (ascent 1.3em + descent 0.2em) so the clip never cuts
    // them; the margins give the space back, keeping the `leading-none` box.
    <p
      style={{
        fontVariationSettings: `"wght" min(calc(${TITLE_WEIGHT.rest} + var(--scroll-wght, 0)), ${TITLE_WEIGHT.peak})`,
      }}
      className="my-[-0.25em] w-max overflow-hidden text-left font-heading text-[clamp(3rem,6vw,6rem)] leading-[1.5] whitespace-pre uppercase"
    >
      {/* The outgoing and incoming titles share one cell while they swap */}
      <span data-title-text className="inline-grid">
        <AnimatePresence initial={false} custom={direction}>
          <motion.span key={current.slug} custom={direction} {...TITLE_SWAP} className="col-start-1 row-start-1">
            {current.title}
          </motion.span>
        </AnimatePresence>
      </span>
    </p>
  );

  return (
    <section ref={sectionRef} className="relative">
      {projects.map((project, i) => (
        <span
          key={project.slug}
          id={project.slug}
          aria-hidden
          ref={(marker) => {
            if (marker) markerRefs.current[i] = marker;
          }}
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
        />
      ))}
      <div
        ref={frameRef}
        className="container flex w-full flex-col gap-6 py-16 md:sticky md:top-0 md:block md:h-svh md:max-w-none md:overflow-hidden md:p-0"
      >
        {title && (
          <h2 className="text-xs font-bold uppercase md:absolute md:top-16 md:left-4">{title}</h2>
        )}

        {/* The title: dim across the frame, and a lit copy clipped to the window's column */}
        <motion.div
          ref={titlesRef}
          aria-hidden
          style={{ "--scroll-wght": scrollBoost } as MotionStyle}
          className="pointer-events-none absolute inset-0 hidden md:block"
        >
          <div className={`absolute bottom-[calc(62%+1.5rem)] ${WINDOW} text-text/15`}>
            {titles}
          </div>
          <div className={`absolute inset-y-0 overflow-hidden ${WINDOW}`}>
            <div className="absolute inset-x-0 bottom-[calc(62%+1.5rem)]">{titles}</div>
          </div>
        </motion.div>

        {/* The active project's description, left of the window */}
        <div className={`absolute top-[calc(38%+1rem)] left-4 hidden md:block ${DESCRIPTION}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={current.slug} {...SWAP} className="flex flex-col gap-2">
              <p className="text-xs text-text-light uppercase">
                {current.role} · {current.year}
              </p>
              <p className="max-w-sm">{current.description}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* The images, sliding through the window */}
        <div
          ref={windowRef}
          className={`md:absolute md:bottom-0 md:overflow-hidden ${WINDOW} ${WINDOW_TOP}`}
        >
          <div data-showcase-strip className="flex flex-col gap-10 md:h-full md:flex-row md:gap-0 md:will-change-transform">
            {projects.map((project, i) => (
              <article
                key={project.slug}
                data-anchor={project.slug}
                className="flex flex-col gap-3 md:h-full md:w-full md:flex-none"
              >
                <ProjectLink
                  project={project}
                  aria-label={`View ${project.title}`}
                  data-cursor="liquid"
                  data-cursor-label="View"
                  className="relative block md:h-full"
                >
                  <ProjectImageTarget
                    slug={project.slug}
                    className="aspect-4/3 md:aspect-auto md:h-full md:rounded-none"
                  >
                    <Image
                      src={project.image.src}
                      alt={project.image.alt}
                      fill
                      // The first ones are in view as soon as the section is; load them early.
                      loading={i < 2 ? "eager" : "lazy"}
                      sizes="(min-width: 768px) 67vw, 100vw"
                      className="object-cover"
                    />
                  </ProjectImageTarget>
                </ProjectLink>
                <div className="flex flex-col gap-1 md:hidden">
                  <div className="flex items-center justify-between text-xs uppercase">
                    <h3 className="font-bold">{project.title}</h3>
                    <span className="text-text-light">{project.year}</span>
                  </div>
                  <p className="max-w-lg text-text-light">{project.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        {seeAll && (
          <PageTransitionLink
            href={PROJECTS_PATH}
            className="flex items-center justify-between border-t border-text/10 pt-6 text-xs font-bold uppercase md:absolute md:bottom-4 md:left-4 md:gap-3 md:border-0 md:pt-0"
          >
            <span>{data.seeAllLabel}</span>
            <span>({getProjects().length}) →</span>
          </PageTransitionLink>
        )}

        {/* Active project and position, bottom right */}
        <div className="absolute right-4 bottom-4 hidden items-center gap-6 text-xs md:flex">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={current.slug} {...SWAP} className="font-bold uppercase">
              {current.title}
            </motion.span>
          </AnimatePresence>
          <span className="flex items-center gap-2 tabular-nums">
            <span>{String(active + 1).padStart(2, "0")}</span>
            <span className="h-3 border-l border-text/30" />
            <span className="text-text-light">{String(projects.length).padStart(2, "0")}</span>
          </span>
        </div>
      </div>
    </section>
  );
}
