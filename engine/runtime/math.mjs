/**
 * PERPLEX Render runtime: the pure math (no React, no DOM), so Node tests can import it directly.
 * Written from standard definitions: linear interpolation with extrapolation modes, the classic
 * easing family (polynomial, sine, circle, exponential, back, elastic, bounce, cubic bezier),
 * colour interpolation in sRGB, and a damped harmonic oscillator for springs.
 */

// ── interpolate

function checkRange(range, name) {
  if (!Array.isArray(range) || range.length < 2) throw new Error(`${name} must have at least 2 elements`);
  for (const v of range) if (typeof v !== "number" || Number.isNaN(v)) throw new Error(`${name} must contain only numbers`);
}

function segment(input, inMin, inMax, outMin, outMax, easing, left, right) {
  let x = input;
  if (x < inMin) {
    if (left === "identity") return x;
    if (left === "clamp") x = inMin;
  }
  if (x > inMax) {
    if (right === "identity") return x;
    if (right === "clamp") x = inMax;
  }
  if (outMin === outMax) return outMin;
  // normalise into 0..1 over the input span, ease, then scale to the output span
  let p = (x - inMin) / (inMax - inMin);
  p = easing(p);
  return outMin + p * (outMax - outMin);
}

/**
 * Map `input` through piecewise-linear ranges. Extrapolation outside the range: "extend" (default,
 * keeps the slope of the edge segment), "clamp" (holds the edge value) or "identity" (returns input).
 */
export function interpolate(input, inputRange, outputRange, options = {}) {
  if (typeof input !== "number") throw new Error("interpolate: input must be a number");
  checkRange(inputRange, "inputRange");
  checkRange(outputRange, "outputRange");
  if (inputRange.length !== outputRange.length) throw new Error("inputRange and outputRange must have the same length");
  for (let i = 1; i < inputRange.length; i++) {
    if (!(inputRange[i] > inputRange[i - 1])) throw new Error(`inputRange must be strictly increasing, got [${inputRange.join(",")}]`);
  }
  const easing = options.easing ?? ((t) => t);
  let left = options.extrapolateLeft ?? "extend";
  let right = options.extrapolateRight ?? "extend";
  // pick the segment: the last one whose start is below the input (edge segments extrapolate)
  let i = 1;
  for (; i < inputRange.length - 1; i++) if (inputRange[i] >= input) break;
  i -= 1;
  return segment(input, inputRange[i], inputRange[i + 1], outputRange[i], outputRange[i + 1], easing, left, right);
}

// ── easing

/** Cubic bezier through (0,0), (x1,y1), (x2,y2), (1,1): solve x(s) = t for s, return y(s). */
function bezier(x1, y1, x2, y2) {
  if (!(x1 >= 0 && x1 <= 1 && x2 >= 0 && x2 <= 1)) throw new Error("bezier x values must be in [0, 1]");
  const A = (a, b) => 1 - 3 * b + 3 * a;
  const B = (a, b) => 3 * b - 6 * a;
  const C = (a) => 3 * a;
  const at = (s, a, b) => ((A(a, b) * s + B(a, b)) * s + C(a)) * s;
  const slope = (s, a, b) => 3 * A(a, b) * s * s + 2 * B(a, b) * s + C(a);
  if (x1 === y1 && x2 === y2) return (t) => Math.min(1, Math.max(0, t));
  const SAMPLES = 11;
  const step = 1 / (SAMPLES - 1);
  const table = new Float64Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) table[i] = at(i * step, x1, x2);
  const solve = (t) => {
    // start from the sampled table, refine by Newton, fall back to bisection where the slope is flat
    let k = 1;
    while (k < SAMPLES - 1 && table[k] <= t) k++;
    k--;
    const frac = (t - table[k]) / (table[k + 1] - table[k]);
    let s = (k + frac) * step;
    const d = slope(s, x1, x2);
    if (d >= 0.001) {
      for (let n = 0; n < 8; n++) {
        const dd = slope(s, x1, x2);
        if (dd === 0) break;
        s -= (at(s, x1, x2) - t) / dd;
      }
      return s;
    }
    if (d === 0) return s;
    let lo = k * step;
    let hi = lo + step;
    for (let n = 0; n < 20; n++) {
      s = (lo + hi) / 2;
      const x = at(s, x1, x2) - t;
      if (Math.abs(x) < 1e-7) break;
      if (x > 0) hi = s;
      else lo = s;
    }
    return s;
  };
  // outside 0..1 the curve holds its end values, so an eased "extend" settles instead of shooting off
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return at(solve(t), y1, y2);
  };
}

function bounce(t) {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) {
    const u = t - 1.5 / 2.75;
    return 7.5625 * u * u + 0.75;
  }
  if (t < 2.5 / 2.75) {
    const u = t - 2.25 / 2.75;
    return 7.5625 * u * u + 0.9375;
  }
  const u = t - 2.625 / 2.75;
  return 7.5625 * u * u + 0.984375;
}

export const Easing = {
  step0: (t) => (t > 0 ? 1 : 0),
  step1: (t) => (t >= 1 ? 1 : 0),
  linear: (t) => t,
  ease: (t) => bezier(0.42, 0, 1, 1)(t),
  quad: (t) => t * t,
  cubic: (t) => t * t * t,
  poly: (n) => (t) => Math.pow(t, n),
  sin: (t) => 1 - Math.cos((t * Math.PI) / 2),
  circle: (t) => 1 - Math.sqrt(1 - t * t),
  exp: (t) => Math.pow(2, 10 * (t - 1)),
  elastic: (bounciness = 1) => {
    const p = bounciness * Math.PI;
    return (t) => 1 - Math.pow(Math.cos((t * Math.PI) / 2), 3) * Math.cos(t * p);
  },
  back: (s = 1.70158) => (t) => t * t * ((s + 1) * t - s),
  bounce,
  bezier,
  in: (easing) => easing,
  out: (easing) => (t) => 1 - easing(1 - t),
  inOut: (easing) => (t) => (t < 0.5 ? easing(t * 2) / 2 : 1 - easing((1 - t) * 2) / 2),
};

// ── colours

const NAMED = { transparent: [0, 0, 0, 0], black: [0, 0, 0, 1], white: [255, 255, 255, 1], red: [255, 0, 0, 1], green: [0, 128, 0, 1], blue: [0, 0, 255, 1] };

function hslToRgb(h, s, l) {
  h = (((h % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const ch = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [ch(h + 1 / 3) * 255, ch(h) * 255, ch(h - 1 / 3) * 255];
}

/** Parse #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), rgba(), hsl(), hsla() and a few names into [r, g, b, a]. */
export function parseColor(c) {
  const s = String(c).trim().toLowerCase();
  if (NAMED[s]) return [...NAMED[s]];
  let m = /^#([0-9a-f]{3,8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join("");
    if (h.length !== 6 && h.length !== 8) throw new Error(`bad colour ${c}`);
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  m = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(s);
  if (m) {
    const parts = m[2].split(/[\s,/]+/).filter(Boolean);
    const num = (v, scale) => (v.endsWith("%") ? (parseFloat(v) / 100) * scale : parseFloat(v));
    const a = parts[3] === undefined ? 1 : num(parts[3], 1);
    if (m[1].startsWith("rgb")) return [num(parts[0], 255), num(parts[1], 255), num(parts[2], 255), a];
    const [r, g, b] = hslToRgb(parseFloat(parts[0]), num(parts[1], 1), num(parts[2], 1));
    return [r, g, b, a];
  }
  throw new Error(`interpolateColors: cannot parse colour "${c}"`);
}

/** Interpolate colours channel by channel in sRGB; output is an rgba() string. */
export function interpolateColors(input, inputRange, outputRange) {
  if (inputRange.length !== outputRange.length) throw new Error("inputRange and outputRange must have the same length");
  const cols = outputRange.map(parseColor);
  const ch = (k) => interpolate(input, inputRange, cols.map((c) => c[k]), { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const r = Math.round(ch(0));
  const g = Math.round(ch(1));
  const b = Math.round(ch(2));
  const a = Math.round(ch(3) * 1000) / 1000;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// ── spring

const DEFAULT_SPRING = { damping: 10, mass: 1, stiffness: 100, overshootClamping: false };

/**
 * Closed-form damped harmonic oscillator m x'' + c x' + k (x - 1) = 0 with x(0) = 0, x'(0) = 0.
 * Returns the normalised displacement 0 -> 1 at `seconds`. A damping ratio of 1 or more is treated
 * as critically damped (measured behaviour of the reference renderer: heavier damping never settles slower).
 */
function oscillator(seconds, { damping: c, mass: m, stiffness: k }) {
  if (seconds <= 0) return 0;
  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  const t = seconds;
  let env;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    env = Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  } else {
    env = Math.exp(-w0 * t) * (1 + w0 * t);
  }
  return 1 - env;
}

/** Frames until the unit spring stays within `eps` of rest (used to stretch a spring to durationInFrames). */
export function measureSpring({ fps, config = {}, threshold = 0.005 }) {
  const cfg = { ...DEFAULT_SPRING, ...config };
  let last = 0;
  // walk forward until the oscillator stays inside the band for one second
  for (let f = 0; f < fps * 600; f++) {
    const v = oscillator(f / fps, cfg);
    if (Math.abs(1 - v) > threshold) last = f + 1;
    if (f - last > fps) break;
  }
  return last;
}

/**
 * spring({ frame, fps, config, from, to, durationInFrames, delay, reverse }): starts at rest at `from`
 * (default 0) and heads to `to` (default 1) under a damped harmonic oscillator.
 */
export function spring({ frame, fps, config = {}, from = 0, to = 1, durationInFrames, delay = 0, reverse = false, durationRestThreshold }) {
  if (typeof fps !== "number" || !(fps > 0)) throw new Error("spring: fps must be a positive number");
  const cfg = { ...DEFAULT_SPRING, ...config };
  let f = frame - delay;
  if (durationInFrames !== undefined) {
    // stretch the spring so its natural settle time lands on durationInFrames; past the end it is exactly at rest
    if (!reverse && f > durationInFrames) return to;
    const natural = measureSpring({ fps, config: cfg, threshold: durationRestThreshold });
    if (reverse) f = durationInFrames - f;
    f = natural === 0 ? f : (f * natural) / durationInFrames;
  } else if (reverse) {
    throw new Error("spring: reverse needs durationInFrames");
  }
  let p = oscillator(f / fps, cfg);
  // overshoot clamping works on the unit progress, bounded by `to` in the direction of travel (measured behaviour)
  if (cfg.overshootClamping) p = to >= from ? Math.min(p, to) : Math.max(p, to);
  return from + (to - from) * p;
}
