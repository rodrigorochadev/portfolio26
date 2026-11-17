"use client";

import { PropsWithChildren, ReactNode, useLayoutEffect, useRef } from "react";
import { cn } from "@/app/src/utils";

/** Horizontal from `md` up; below it the content just stacks and scrolls normally. */
const HORIZONTAL = "(min-width: 48rem)";
/** Room for the fixed header when a hash link lands on a stacked item (as `scroll-mt-16`). */
const ANCHOR_OFFSET = 64;

type HorizontalScrollProps = PropsWithChildren<{
  /** Stays above the track while it scrolls, e.g. the section title. */
  header?: ReactNode;
  /**
   * Ids for hash links (`#id`), each matching an element in the track with `data-anchor="id"`.
   * The link lands where that element is scrolled into view, horizontal or stacked.
   */
  anchors?: string[];
  className?: string;
}>;

/**
 * Pins its content while the page scrolls past and turns that vertical scroll into horizontal
 * movement of the track: the section is as tall as the track is wide, so every pixel scrolled
 * moves the track one pixel left. The transform is written in the scroll event itself (not on a
 * later frame), so anything measuring the track right after a scroll, like the image transition
 * landing on a card, sees it already in place.
 */
export default function HorizontalScroll({
  header,
  anchors = [],
  className,
  children,
}: HorizontalScrollProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const markerRefs = useRef(new Map<string, HTMLSpanElement>());

  // Layout effect: markers must be in place before Next scrolls to a #hash on arrival
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const frame = frameRef.current;
    const track = trackRef.current;
    if (!section || !frame || !track) return;

    const query = window.matchMedia(HORIZONTAL);
    let range = 0;

    const update = () => {
      const scrolled = Math.min(Math.max(-section.getBoundingClientRect().top, 0), range);
      track.style.transform = range ? `translate3d(${-scrolled}px, 0, 0)` : "";
    };

    const measure = () => {
      const horizontal = query.matches;
      range = horizontal ? Math.max(0, track.scrollWidth - track.clientWidth) : 0;
      section.style.height = horizontal ? `${frame.offsetHeight + range}px` : "";

      const sectionTop = section.getBoundingClientRect().top;
      for (const [id, marker] of markerRefs.current) {
        const item = track.querySelector<HTMLElement>(`[data-anchor="${CSS.escape(id)}"]`);
        if (!item) continue;
        const top = horizontal
          ? Math.min(item.offsetLeft, range)
          : item.getBoundingClientRect().top - sectionTop - ANCHOR_OFFSET;
        marker.style.top = `${Math.max(0, top)}px`;
      }
      update();
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(frame);
    resizeObserver.observe(track);
    query.addEventListener("change", measure);
    window.addEventListener("scroll", update, { passive: true });

    return () => {
      resizeObserver.disconnect();
      query.removeEventListener("change", measure);
      window.removeEventListener("scroll", update);
      section.style.height = "";
      track.style.transform = "";
    };
  }, []);

  return (
    <div ref={sectionRef} className={cn("relative", className)}>
      {anchors.map((id) => (
        <span
          key={id}
          id={id}
          aria-hidden
          ref={(marker) => {
            if (!marker) return;
            markerRefs.current.set(id, marker);
            return () => {
              markerRefs.current.delete(id);
            };
          }}
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
        />
      ))}
      <div
        ref={frameRef}
        className="md:sticky md:top-0 md:flex md:h-svh md:flex-col md:justify-center md:overflow-x-clip"
      >
        <div className="container flex w-full flex-col gap-6">
          {header}
          <div ref={trackRef} className="relative md:will-change-transform">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
