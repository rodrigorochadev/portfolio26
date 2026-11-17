import { create } from "zustand";

type IntroState = {
  /** The background has drawn its first frame; the intro screen can finish. */
  backgroundReady: boolean;
  /** The intro screen is lifting (or was skipped): the page's entrance (hero title, header) plays. */
  ready: boolean;
  setBackgroundReady: () => void;
  start: () => void;
};

/**
 * Orchestrates the first load: the intro screen holds until the background is ready, then lifts,
 * and the hero title and header play their entrance as it does. `ready` stays true for the rest of
 * the visit, so client navigations never wait.
 */
export const useIntro = create<IntroState>((set) => ({
  backgroundReady: false,
  ready: false,
  setBackgroundReady: () => set({ backgroundReady: true }),
  start: () => set({ ready: true }),
}));

/** Whether the page's entrance can play, i.e. the intro screen is out of the way. */
export const useIntroReady = () => useIntro((s) => s.ready);
