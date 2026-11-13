export type GrainientSettings = {
  // Motion
  timeSpeed: number;
  warpStrength: number;
  warpFrequency: number;
  warpSpeed: number;
  warpAmplitude: number;
  rotationAmount: number;
  noiseScale: number;

  // Color blending
  /** One side of the gradient, before the blob. */
  startColor: string;
  /** The main band through the middle; the only part the hover glow lights. */
  blobColor: string;
  /** The other side of the gradient, after the blob. */
  endColor: string;
  colorBalance: number;
  blendAngle: number;
  blendSoftness: number;

  // Grain
  grainAmount: number;
  grainScale: number;
  grainAnimated: boolean;

  // Color grading
  contrast: number;
  gamma: number;
  saturation: number;

  // Framing
  centerX: number;
  centerY: number;
  zoom: number;

  // Pointer hover — only lights the blobColor band
  hoverColor: string;
  /** Radius as a fraction of the viewport height. */
  hoverRadius: number;
  hoverIntensity: number;
  /** How strongly the gradient bends toward the cursor. 0 disables it. */
  hoverWarp: number;

  /** Length of the settle-in animation on first load, in ms. 0 disables it. */
  introDuration: number;
};

export type BackgroundProps = Partial<GrainientSettings> & {
  className?: string;
  /** Settings layered on top while the light theme is active. */
  light?: Partial<GrainientSettings>;
};
