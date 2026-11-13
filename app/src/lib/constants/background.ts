import type { BackgroundProps } from "@/app/src/components/background/types";

export const BACKGROUND_PROPS = {
  startColor: "#000000",
  blobColor: "#194e46",
  endColor: "#000000",
  timeSpeed: 1,
  colorBalance: -0.14,
  warpStrength: 3.55,
  warpFrequency: 7.8,
  warpSpeed: 0.5,
  warpAmplitude: 35,
  blendAngle: 36,
  blendSoftness: 0.21,
  rotationAmount: 100,
  noiseScale: 2.45,
  grainAmount: 0.08,
  grainScale: 2.6,
  grainAnimated: false,
  contrast: 1.5,
  gamma: 0.95,
  saturation: 1.2,
  centerX: 0.33,
  centerY: 0.49,
  zoom: 1.1,
  hoverColor: "#2fd3b0",
  hoverRadius: 0.22,
  hoverIntensity: 0.45,
  hoverWarp: 0.18,
  /**
   * A quieter take for the light theme: a near-white base with a pale band, and flatter grading so
   * the pale colors aren't pushed to white. Project pages swap in their own `background.light`.
   */
  light: {
    startColor: "#ffffff",
    blobColor: "#b6edb8",
    endColor: "#ffffff",
    hoverColor: "#a4eba6",
    grainAmount: 0.04,
    contrast: 1,
    gamma: 1,
    saturation: 1,
    hoverIntensity: 0.1,
  },
} satisfies BackgroundProps;
