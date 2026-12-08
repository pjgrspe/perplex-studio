// Types for the pure motion math in "@perplex/frames" (engine/runtime/math.mjs).
export type EasingFn = (t: number) => number;
export type Extrapolate = "extend" | "clamp" | "identity";
export type InterpolateOptions = { easing?: EasingFn; extrapolateLeft?: Extrapolate; extrapolateRight?: Extrapolate };
export declare function interpolate(input: number, inputRange: readonly number[], outputRange: readonly number[], options?: InterpolateOptions): number;
export declare function interpolateColors(input: number, inputRange: readonly number[], outputRange: readonly string[]): string;
export declare function parseColor(c: string): [number, number, number, number];
export type SpringConfig = { damping?: number; mass?: number; stiffness?: number; overshootClamping?: boolean };
export declare function measureSpring(o: { fps: number; config?: SpringConfig; threshold?: number }): number;
export declare function spring(o: {
  frame: number;
  fps: number;
  config?: SpringConfig;
  from?: number;
  to?: number;
  durationInFrames?: number;
  delay?: number;
  reverse?: boolean;
  durationRestThreshold?: number;
}): number;
export declare const Easing: {
  step0: EasingFn;
  step1: EasingFn;
  linear: EasingFn;
  ease: EasingFn;
  quad: EasingFn;
  cubic: EasingFn;
  poly: (n: number) => EasingFn;
  sin: EasingFn;
  circle: EasingFn;
  exp: EasingFn;
  elastic: (bounciness?: number) => EasingFn;
  back: (s?: number) => EasingFn;
  bounce: EasingFn;
  bezier: (x1: number, y1: number, x2: number, y2: number) => EasingFn;
  in: (easing: EasingFn) => EasingFn;
  out: (easing: EasingFn) => EasingFn;
  inOut: (easing: EasingFn) => EasingFn;
};
