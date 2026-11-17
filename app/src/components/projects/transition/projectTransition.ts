import { create } from "zustand";
import { useState } from "react";

export type Rect = { top: number; left: number; width: number; height: number };
/** How much is cut off each side of a rect, in px. */
export type Inset = { top: number; right: number; bottom: number; left: number };

export const NO_INSET: Inset = { top: 0, right: 0, bottom: 0, left: 0 };

/** Timings in seconds. The destination page finishes fading in just before the image lands. */
export const TIMING = {
  leave: 0.5,
  fly: 1.1,
  enter: 0.7,
  get enterDelay() {
    return this.fly - this.enter - 0.1;
  },
};

/** easeInOutQuint: a soft start, a long glide, and a gentle settle. */
export const FLY_EASE = [0.83, 0, 0.17, 1] as const;

/** The "liquify" ripple on the flying image. Keep it subtle: it should read as fluid, not warped. */
export const LIQUIFY = {
  /** Peak displacement, in CSS px. */
  strength: 52,
  /** Noise frequency [x, y]; lower means broader, slower-looking waves. */
  frequency: [0.005, 0.008] as const,
  /** How much the noise reshapes over time (fraction of the frequency), so the ripple keeps flowing. */
  flow: 0.2,
  /** How far into the expansion the ripple has fully settled (must be < 1). */
  settle: 0.8,
};

type Flight = {
  /** Distinguishes flights, so a page only treats itself as the destination of the one it mounted during. */
  id: number;
  slug: string;
  /** The exact file the source image is showing, so the moving copy is already loaded. */
  src: string;
  from: Rect;
  /** What the source's clipping ancestors cut off it, e.g. an image half out of the showcase window. */
  fromClip: Inset;
  radius: string;
  /** Source image's inner scale (hover zoom) at click time, eased to `toScale` during the flight. */
  scale: number;
  /** Set once the destination image has mounted and been measured. */
  to: Rect | null;
  /** Like `fromClip`, for the destination. */
  toClip: Inset;
  /** The destination image's inner scale (e.g. the showcase's settle zoom), landed on exactly. */
  toScale: number;
  /** The copy has reached the destination, which can now show itself underneath it. */
  landed: boolean;
};

type ProjectTransitionState = {
  flight: Flight | null;
  begin: (flight: Omit<Flight, "id" | "to" | "toClip" | "toScale" | "landed">) => void;
  land: (slug: string, to: Rect, toClip: Inset, toScale: number) => void;
  arrive: () => void;
  finish: () => void;
  /** A plain page change (no image): the page fades out, then the next one fades in. */
  navigation: { id: number } | null;
  beginNavigation: () => void;
  endNavigation: (id: number) => void;
};

let lastFlightId = 0;
let lastNavigationId = 0;

/**
 * One project image flying between pages. The overlay renders it on top; the destination image
 * stays hidden until the copy has landed exactly over it, then the copy is removed.
 */
export const useProjectTransition = create<ProjectTransitionState>(
  (set, get) => ({
    flight: null,
    begin: (flight) =>
      set({
        flight: { ...flight, id: ++lastFlightId, to: null, toClip: NO_INSET, toScale: 1, landed: false },
      }),
    land: (slug, to, toClip, toScale) => {
      const { flight } = get();
      if (flight && flight.slug === slug && !flight.to)
        set({ flight: { ...flight, to, toClip, toScale } });
    },
    arrive: () => {
      const { flight } = get();
      if (flight?.to && !flight.landed)
        set({ flight: { ...flight, landed: true } });
    },
    finish: () => set({ flight: null }),
    navigation: null,
    beginNavigation: () => set({ navigation: { id: ++lastNavigationId } }),
    endNavigation: (id) => {
      if (get().navigation?.id === id) set({ navigation: null });
    },
  }),
);

/** Id of the flight in progress, if any; read once at mount to know if this is its destination. */
export function currentFlightId(slug?: string) {
  const { flight } = useProjectTransition.getState();
  if (!flight || (slug && flight.slug !== slug)) return null;
  return flight.id;
}

/** Id of the page navigation in progress, if any; read once at mount like `currentFlightId`. */
export function currentNavigationId() {
  return useProjectTransition.getState().navigation?.id ?? null;
}

export function toRect({ top, left, width, height }: DOMRect): Rect {
  return { top, left, width, height };
}

/**
 * How much of `element` (at `box`) its clipping ancestors cut off on each side, so the flying copy
 * shows only what was visible, e.g. an image half slid out of the showcase window.
 */
export function clippedInset(element: HTMLElement, box: DOMRect): Inset {
  let { top, right, bottom, left } = box;
  for (let el = element.parentElement; el; el = el.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(el);
    if (overflowX === "visible" && overflowY === "visible") continue;
    const clip = el.getBoundingClientRect();
    if (overflowX !== "visible") {
      left = Math.max(left, clip.left);
      right = Math.min(right, clip.right);
    }
    if (overflowY !== "visible") {
      top = Math.max(top, clip.top);
      bottom = Math.min(bottom, clip.bottom);
    }
  }
  return {
    top: Math.max(0, top - box.top),
    right: Math.max(0, box.right - right),
    bottom: Math.max(0, box.bottom - bottom),
    left: Math.max(0, left - box.left),
  };
}

export const toClipPath = ({ top, right, bottom, left }: Inset) =>
  `inset(${top}px ${right}px ${bottom}px ${left}px)`;

/**
 * False while the page is the destination of the flight it mounted during, until the image has
 * landed and the flying copy is gone; true otherwise. Lets entry animations wait for the flight.
 */
export function useArrivalSettled(slug: string) {
  // Always null on the server and on a fresh load, so it never affects hydration.
  const [arrivingFlight] = useState(() => currentFlightId(slug));
  return useProjectTransition((s) => arrivingFlight === null || s.flight?.id !== arrivingFlight);
}
