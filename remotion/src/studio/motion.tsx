import React, { createContext, useContext } from "react";
import { Easing, interpolate, useCurrentFrame } from "@perplex/frames";

/**
 * Studio motion kit. Primitives for motion that reads as directed rather than generated.
 * The doctrine behind every number lives in references/motion-craft.md; read that first.
 *
 * Time model: components that should respond to motion blur, speed ramps or stepped cadence
 * read time with `useTime()` instead of `useCurrentFrame()`. Wrappers (<MotionBlur>, <TimeRemap>,
 * <Posterize>) override that time for their subtree. Inside a <Sequence>, wrap again: the
 * override is absolute, it does not know about the Sequence offset.
 */

// ─────────────────────────────────────────────── time

const TimeCtx = createContext<number | null>(null);

/** Current time in (possibly fractional) frames, honouring any enclosing time wrapper. */
export function useTime(): number {
  const frame = useCurrentFrame();
  const t = useContext(TimeCtx);
  return t ?? frame;
}

export const TimeAt: React.FC<{ t: number; children: React.ReactNode }> = ({ t, children }) => (
  <TimeCtx.Provider value={t}>{children}</TimeCtx.Provider>
);

/** Remap time for a subtree: speed ramps, freezes, reverse. `map` receives the outer time. */
export const TimeRemap: React.FC<{ map: (t: number) => number; children: React.ReactNode }> = ({ map, children }) => {
  const t = useTime();
  return <TimeAt t={map(t)}>{children}</TimeAt>;
};

/**
 * Speed ramp as a time map. `rate(t)` is the playback speed at outer time t (1 = normal).
 * Source time is the integral of rate, so a ramp never jumps. Integrated in quarter frames.
 */
export function rampTime(rate: (t: number) => number) {
  const cache: number[] = [0];
  const STEP = 0.25;
  return (t: number) => {
    if (t <= 0) return t;
    const n = Math.floor(t / STEP);
    for (let i = cache.length; i <= n; i++) cache[i] = cache[i - 1] + rate((i - 1) * STEP + STEP / 2) * STEP;
    return cache[n] + rate(n * STEP) * (t - n * STEP);
  };
}

/** Stepped cadence (stop-motion / graphic register): quantize time to `fps` steps per second. */
export const Posterize: React.FC<{ fps?: number; children: React.ReactNode }> = ({ fps = 12, children }) => {
  const t = useTime();
  const step = 30 / fps;
  return <TimeAt t={Math.floor(t / step) * step}>{children}</TimeAt>;
};

/**
 * Real motion blur: renders the subtree at `samples` sub-frame times across the shutter and
 * averages them (layer k gets opacity 1/(k+1), which stacks to an equal-weight mean).
 * 180 degrees is film-standard; 240+ gives a smear. Wrap only fast movers, never a full scene
 * with heavy SVG filters inside; cost is linear in samples.
 */
export const MotionBlur: React.FC<{ samples?: number; shutter?: number; children: React.ReactNode }> = ({
  samples = 8,
  shutter = 180,
  children,
}) => {
  const t = useTime();
  const span = shutter / 360;
  const layers = [];
  for (let k = 0; k < samples; k++) {
    const st = t - (span * k) / Math.max(1, samples - 1);
    layers.push(
      <div key={k} style={{ position: "absolute", inset: 0, opacity: 1 / (k + 1) }}>
        <TimeAt t={st}>{children}</TimeAt>
      </div>,
    );
  }
  return <div style={{ position: "absolute", inset: 0 }}>{layers.reverse()}</div>;
};

// ─────────────────────────────────────────────── beat grid

/** Frames per beat. Compute beats as round(i * fpb); never accumulate rounded beats (drift). */
export const fpb = (bpm: number, fps = 30) => (fps * 60) / bpm;
export const beat = (i: number, bpm: number, fps = 30) => Math.round(i * fpb(bpm, fps));
/** A move that must land on a hit starts early: ~3 frames at 30fps (100ms) by default. */
export const leadIn = (hitFrame: number, frames = 3) => hitFrame - frames;

// ─────────────────────────────────────────────── easing by role

export const EASE = {
  /** Arrivals: fast start, long settle. */
  arrive: Easing.bezier(0.16, 1, 0.3, 1),
  arriveHard: Easing.out(Easing.poly(5)),
  /** Exits and zoom-throughs: accelerate away. */
  exit: Easing.in(Easing.poly(5)),
  exitSoft: Easing.in(Easing.poly(4)),
  /** Camera travel and colour floods. */
  travel: Easing.inOut(Easing.poly(3)),
  quintInOut: Easing.bezier(0.83, 0, 0.17, 1),
  /** Text match cut: the measured 85% easy-ease. Swap content at the 50% speed peak. */
  match: Easing.bezier(0.85, 0, 0.15, 1),
  drawer: Easing.bezier(0.32, 0.72, 0, 1),
  linear: Easing.linear,
};

/**
 * Spring config from a damping ratio. 1.0 never overshoots; 0.7-0.85 reads premium;
 * 0.4-0.6 playful; below 0.3 cartoon. The default spring() with no config is 0.5: do not use it raw.
 * Only position and size may overshoot; opacity and colour never spring.
 */
export function springOf(zeta: number, stiffness = 100, mass = 1) {
  return { stiffness, mass, damping: zeta * 2 * Math.sqrt(stiffness * mass), overshootClamping: zeta >= 1 };
}

/** Clamped 0..1 over [start, start+dur] with a role ease. */
export function ramp(t: number, start: number, dur: number, easing: (x: number) => number = EASE.arrive) {
  return interpolate(t, [start, start + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
}

/**
 * "Never fully lands": covers 87% of the distance in the first 20% of the duration, then
 * creeps the rest until the last frame, so a held frame still feels alive without idle loops.
 * Use on durations of 2.5s or more and start the next move at ~60% of this one.
 */
export const extended: (x: number) => number = (() => {
  const N = 512;
  const build = (tau: number) => {
    const c = 0.08;
    const v = (t: number) => (1 - Math.exp(-t / 0.04)) * (Math.exp(-t / tau) + c * Math.exp(-t / 0.29));
    const acc = new Float64Array(N + 1);
    for (let i = 1; i <= N; i++) acc[i] = acc[i - 1] + v((i - 0.5) / N) / N;
    const total = acc[N];
    for (let i = 0; i <= N; i++) acc[i] /= total;
    return acc;
  };
  let lo = 0.005;
  let hi = 1;
  let lut = build(0.1);
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    lut = build(mid);
    if (lut[Math.round(0.2 * N)] > 0.87) lo = mid;
    else hi = mid;
  }
  return (x: number) => {
    const p = Math.min(Math.max(x, 0), 1) * N;
    const i = Math.floor(p);
    return i >= N ? 1 : lut[i] + (lut[i + 1] - lut[i]) * (p - i);
  };
})();

/**
 * Nudge: slow-fast-slow group slide. Ramp 10% of distance in 20% of time, burst 65% in 18%,
 * tail 25% over the last 62%. Reveal new content during the burst.
 */
export function nudge(t: number, start: number, dur: number, distance: number) {
  return interpolate(t, [start, start + dur * 0.2, start + dur * 0.38, start + dur], [0, 0.1 * distance, 0.75 * distance, distance], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (x) => x,
  });
}
// interpolate() takes one easing for all segments, so nudge uses a piecewise version:
export function nudgeEased(t: number, start: number, dur: number, distance: number) {
  const a = start + dur * 0.2;
  const b = start + dur * 0.38;
  if (t <= start) return 0;
  if (t < a) return 0.1 * distance * Easing.in(Easing.poly(4))((t - start) / (a - start));
  if (t < b) return distance * (0.1 + 0.65 * ((t - a) / (b - a)));
  if (t < start + dur) return distance * (0.75 + 0.25 * Easing.out(Easing.poly(5))((t - b) / (start + dur - b)));
  return distance;
}

// ─────────────────────────────────────────────── seams (scene transitions)

/**
 * Cut the Curve: the outgoing hero accelerates out along a vector, the cut lands mid-motion,
 * and the incoming hero keeps the same vector while decelerating. Travel ~12% of the frame,
 * never fully off-screen. Hard switch at `cut`, no crossfade.
 * Returns transform/opacity for the OUTGOING (t < cut) or INCOMING (t >= cut) element.
 */
export function cutTheCurve(t: number, cut: number, opts: { dx?: number; dy?: number; exitDur?: number; enterDur?: number } = {}) {
  const { dx = -230, dy = 0, exitDur = 10, enterDur = 13 } = opts;
  if (t < cut) {
    const p = ramp(t, cut - exitDur, exitDur, EASE.exit);
    const fade = 1 - ramp(t, cut - exitDur * 0.3, exitDur * 0.3, EASE.linear) * 0.7;
    return { side: "out" as const, x: dx * p, y: dy * p, opacity: fade, active: true };
  }
  const p = ramp(t, cut, enterDur, EASE.arriveHard);
  return { side: "in" as const, x: -dx * (1 - p), y: -dy * (1 - p), opacity: 0.35 + 0.65 * ramp(t, cut, enterDur * 0.4, EASE.linear), active: true };
}

/**
 * Zoom-through (push into the next scene). Outgoing grows 1 -> 1.2 with blur; incoming starts
 * at 0.75, blurred, and settles on an expo-out. Keep the Z sign consistent across the seam:
 * a growing exit is answered by an entry that also grows (from small to 1).
 * `pull` reverses it (exit shrinks, entry retracts from large): use for arrivals and payoffs.
 */
export function zoomThrough(t: number, cut: number, opts: { pull?: boolean; blur?: number; exitDur?: number; enterDur?: number } = {}) {
  const { pull = false, blur = 10, exitDur = 6, enterDur = 15 } = opts;
  if (t < cut) {
    const p = ramp(t, cut - exitDur, exitDur, EASE.exitSoft);
    return { side: "out" as const, scale: 1 + (pull ? -0.2 : 0.2) * p, blur: blur * p, opacity: 1 };
  }
  const p = ramp(t, cut, enterDur, Easing.out(Easing.exp));
  const from = pull ? 1.25 : 0.75;
  return { side: "in" as const, scale: from + (1 - from) * p, blur: blur * (1 - p), opacity: 0.15 + 0.85 * p };
}

/** Rack focus: blur spikes to a peak around `cut` with a slight lens-breathing scale. */
export function rackFocus(t: number, cut: number, opts: { peak?: number; half?: number } = {}) {
  const { peak = 10, half = 6 } = opts;
  const d = Math.abs(t - cut);
  const p = d >= half ? 0 : Easing.inOut(Easing.poly(3))(1 - d / half);
  return { blur: peak * p, scale: 1 + 0.06 * p };
}

/** Iris: clip-path circle opening from a point (often the thing that caused the cut). */
export function iris(t: number, start: number, dur: number, x: number, y: number, maxR: number) {
  const r = maxR * ramp(t, start, dur, Easing.in(Easing.poly(3)));
  return `circle(${r}px at ${x}px ${y}px)`;
}

/** Dip cut: darken the outgoing frame for its last 3 frames so the cut reads deliberate. */
export function dip(t: number, cut: number, frames = 3, amount = 0.4) {
  return t >= cut - frames && t < cut ? amount : 0;
}

// ─────────────────────────────────────────────── camera

export type CamKey = { t: number; x?: number; y?: number; scale?: number; rotate?: number; ease?: (x: number) => number };

/**
 * Virtual 2D camera. Keys are absolute frames; each segment eases with the ease of the key it
 * travels TO (default: travel in/out; use EASE.arrive on the final arrival key).
 * Establish, travel, arrive. Never add a slow creeping push late in a scene.
 */
export function camera(t: number, keys: CamKey[]) {
  const pick = (k: CamKey, prop: "x" | "y" | "scale" | "rotate") => k[prop] ?? (prop === "scale" ? 1 : 0);
  if (t <= keys[0].t) return { x: pick(keys[0], "x"), y: pick(keys[0], "y"), scale: pick(keys[0], "scale"), rotate: pick(keys[0], "rotate") };
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (t < b.t) {
      const p = (b.ease ?? EASE.travel)((t - a.t) / (b.t - a.t));
      const lerp = (prop: "x" | "y" | "rotate") => pick(a, prop) + (pick(b, prop) - pick(a, prop)) * p;
      // perceptual scale: interpolate in log space so zooms feel even
      const scale = Math.exp(Math.log(pick(a, "scale")) + (Math.log(pick(b, "scale")) - Math.log(pick(a, "scale"))) * p);
      return { x: lerp("x"), y: lerp("y"), scale, rotate: lerp("rotate") };
    }
  }
  const z = keys[keys.length - 1];
  return { x: pick(z, "x"), y: pick(z, "y"), scale: pick(z, "scale"), rotate: pick(z, "rotate") };
}

/** Wrap a world in the camera. `depth` < 1 for background layers (parallax), > 1 for foreground. */
export const Cam: React.FC<{ cam: ReturnType<typeof camera>; depth?: number; origin?: string; children: React.ReactNode; style?: React.CSSProperties }> = ({
  cam,
  depth = 1,
  origin = "50% 50%",
  children,
  style,
}) => {
  const s = Math.exp(Math.log(cam.scale) * depth);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        transformOrigin: origin,
        transform: `translate(${-cam.x * depth}px, ${-cam.y * depth}px) scale(${s}) rotate(${cam.rotate * depth}deg)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Deterministic smooth noise (value noise, cosine-interpolated) for handheld drift on stages only. */
export function smoothNoise(seed: number, x: number) {
  const h = (n: number) => {
    const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x);
  const f = x - i;
  const u = (1 - Math.cos(f * Math.PI)) / 2;
  return h(i) * (1 - u) + h(i + 1) * u - 0.5;
}

// ─────────────────────────────────────────────── kinetic type

export type Role = "anchor" | "normal" | "light";
const ROLE = {
  anchor: { dy: 70, dur: 5.5 },
  normal: { dy: 45, dur: 4.5 },
  light: { dy: 36, dur: 3.5 },
};

/**
 * Waterfall: weighted per-word entry. Opacity is a binary set (no fade); anchors travel further
 * and take longer; each word starts as the previous one settles, gaps shrink by x0.84.
 * Returns per-word { y, visible } so callers keep full control of layout.
 */
export function waterfall(t: number, start: number, roles: Role[], opts: { gap?: number; shrink?: number } = {}) {
  const { gap = 3, shrink = 0.84 } = opts;
  let at = start;
  return roles.map((r, i) => {
    const s = at;
    at += Math.max(1, gap * Math.pow(shrink, i));
    const { dy, dur } = ROLE[r];
    const p = ramp(t, s, dur, EASE.arriveHard);
    return { visible: t >= s, y: dy * (1 - p), start: s };
  });
}

/** Blur-in: focus pulls a word sharp with no translate. Replaces the generic mask rise. */
export function blurIn(t: number, start: number, dur = 4, peak = 6) {
  const p = ramp(t, start, dur, EASE.arrive);
  return { filter: `blur(${(peak * (1 - p)).toFixed(2)}px)`, opacity: p };
}

/** Ink-up: colour arrives from a pale tint to ink, no movement at all. */
export function inkUp(t: number, start: number, dur = 3) {
  return ramp(t, start, dur, EASE.arrive);
}

/** Split a string into letters with a 1-frame stagger helper. */
export const letters = (s: string) => Array.from(s);

// ─────────────────────────────────────────────── impacts & finish

/** Deterministic hash in [0,1) for quantized jitter (never Math.random in a render). */
export function hash01(n: number, seed = 0) {
  const s = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Impact shake: amp * e^(-t/tau), dry in ~6f. Above ~20px it reads as a glitch, not a hit. */
export function shake(t: number, at: number, amp = 14, tau = 1.8) {
  if (t < at) return { x: 0, y: 0 };
  const d = t - at;
  const env = amp * Math.exp(-d / tau);
  if (env < 0.4) return { x: 0, y: 0 };
  return { x: env * Math.sin(d * 2.9 + 0.6), y: env * 0.6 * Math.sin(d * 3.7 + 2.1) };
}

/**
 * Crash zoom: 7f anticipation pull-back (~3.5%), then a 6f ease-in push to `to` that lands on
 * `hit`. Pair with shake(t, hit) and blur only the push, never the shake.
 */
export function crashZoom(t: number, hit: number, to = 2.4, push = 6, wind = 7) {
  const a = hit - push - wind;
  if (t < a) return 1;
  if (t < hit - push) return 1 - 0.035 * ramp(t, a, wind, EASE.travel);
  if (t < hit) {
    const p = Easing.in(Easing.poly(3))((t - (hit - push)) / push);
    return Math.exp(Math.log(0.965) + (Math.log(to) - Math.log(0.965)) * p);
  }
  return to;
}

/**
 * Chromatic split on a stepped clock: offsets re-roll every `step` frames from a hash, under a
 * 1 -> 0 envelope (poly(3) in) across `dur`, clamped to 0 after. Max 4-14px; vertical 35%.
 */
export function rgbSplit(t: number, start: number, dur = 12, max = 12, step = 2, seed = 1) {
  if (t < start || t > start + dur) return { x: 0, y: 0 };
  const env = 1 - Easing.in(Easing.poly(3))((t - start) / dur);
  const q = Math.floor((t - start) / step);
  const sx = hash01(q, seed) > 0.5 ? 1 : -1;
  return { x: sx * max * env * (0.55 + 0.45 * hash01(q, seed + 7)), y: max * 0.35 * env * (hash01(q, seed + 13) - 0.5) * 2 };
}

/**
 * Directional speed blur for one axis-moving element: blur proportional to real velocity,
 * computed by central difference of the caller's position function. Skips slow frames.
 * Cheaper than <MotionBlur> and never greys out near-static frames.
 */
export const SpeedBlur: React.FC<{
  pos: (t: number) => { x: number; y: number };
  gain?: number;
  max?: number;
  id: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ pos, gain = 0.45, max = 18, id, children, style }) => {
  const t = useTime();
  const a = pos(t - 0.5);
  const b = pos(t + 0.5);
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const sx = Math.min(max, Math.abs(vx) * gain);
  const sy = Math.min(max, Math.abs(vy) * gain);
  const on = sx > 0.35 || sy > 0.35;
  return (
    <div style={{ ...style, filter: on ? `url(#${id})` : undefined }}>
      {on ? (
        <svg width="0" height="0" style={{ position: "absolute" }}>
          <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={`${sx.toFixed(2)} ${sy.toFixed(2)}`} />
          </filter>
        </svg>
      ) : null}
      {children}
    </div>
  );
};

/** Flash cut envelope: a warm radial peaks at the cut. 0 -> 0.85 over `pre`, back to 0 over `post`. */
export function flash(t: number, cut: number, pre = 5, post = 5, peak = 0.85) {
  if (t < cut - pre || t > cut + post) return 0;
  return t < cut ? peak * Easing.in(Easing.poly(2))((t - (cut - pre)) / pre) : peak * (1 - Easing.out(Easing.poly(2))((t - cut) / post));
}

/**
 * Light-leak burn across a cut: three warm ellipses sweep diagonally; intensity climbs t^2 into
 * the cut and decays after. Returns the overlay plus a `grade` filter for the page underneath:
 * light alone reads as a sticker, the page must also overexpose at the peak.
 */
export function leakBurn(t: number, cut: number, rise = 20, fall = 30) {
  let e = 0;
  if (t >= cut - rise && t < cut) e = Math.pow((t - (cut - rise)) / rise, 2);
  else if (t >= cut && t < cut + fall) e = Math.pow(1 - (t - cut) / fall, 1.6);
  const sweep = interpolate(t, [cut - rise, cut + fall], [-0.6, 0.6], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return {
    e,
    grade: e > 0.01 ? `brightness(${1 + 0.85 * e}) contrast(${1 - 0.5 * e}) saturate(${1 - 0.25 * e})` : undefined,
    sweep,
  };
}

export const LeakOverlay: React.FC<{ e: number; sweep: number; w: number; h: number; colors?: [string, string, string] }> = ({
  e,
  sweep,
  w,
  h,
  colors = ["#c2311a", "#ff5a1f", "#ffb347"],
}) => {
  if (e <= 0.01) return null;
  const sizes = [1.6, 1.2, 0.9];
  return (
    <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", pointerEvents: "none", overflow: "hidden" }}>
      {colors.map((c, i) => {
        const s = Math.max(w, h) * sizes[i];
        const cx = w / 2 + sweep * w * (1 + i * 0.25);
        const cy = h / 2 - sweep * h * (0.6 + i * 0.2);
        return (
          <div
            key={c}
            style={{
              position: "absolute",
              left: cx - s / 2,
              top: cy - s * 0.3,
              width: s,
              height: s * 0.6,
              borderRadius: "50%",
              transform: "rotate(-34deg)",
              background: `radial-gradient(ellipse, ${c} 0%, transparent 65%)`,
              opacity: e,
            }}
          />
        );
      })}
    </div>
  );
};

// ─────────────────────────────────────────────── type helpers

/**
 * Karaoke fill: returns a mask-image that lights a word left to right as `p` goes 0 -> 1.
 * Stack a dim copy underneath and put this mask on the lit copy.
 */
export function karaokeMask(p: number) {
  const e = p * 108 - 4;
  return `linear-gradient(90deg, #000 ${e - 4}%, transparent ${e + 4}%)`;
}

/**
 * Slot roll: position of a vertical word wheel. Steps at `starts` (frames); each roll takes
 * `dur` frames on 0.7*quint-out + 0.3*back-out, so it lands with a tiny kick.
 * Returns the fractional index; render rows at (i - index) * lineHeight inside a mask.
 */
export function slotRoll(t: number, starts: number[], dur = 10) {
  const quint = Easing.out(Easing.poly(5));
  const back = Easing.out(Easing.back(1.6));
  let idx = 0;
  for (const s of starts) {
    const p = Math.min(Math.max((t - s) / dur, 0), 1);
    idx += 0.7 * quint(p) + 0.3 * back(p);
  }
  return idx;
}

// ─────────────────────────────────────────────── fitting type

export type FontSpec = { family: string; weight?: number; style?: "normal" | "italic"; letterSpacingEm?: number };
let measureCtx: CanvasRenderingContext2D | null = null;

/** Rendered width of a single line in px (canvas measureText; studio fonts are loaded before frames render). */
export function measureLine(text: string, font: FontSpec, size: number) {
  if (typeof document === "undefined") return text.length * size * 0.6;
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return text.length * size * 0.6;
  measureCtx.font = `${font.style ?? "normal"} ${font.weight ?? 400} ${size}px ${font.family}`;
  const w = measureCtx.measureText(text).width;
  return w + (font.letterSpacingEm ?? 0) * size * Math.max(0, Array.from(text).length - 1);
}

/** Largest size <= maxSize at which `text` fits `maxWidth`. Use for every hero line: never eyeball. */
export function fitSize(text: string, font: FontSpec, maxWidth: number, maxSize: number) {
  const w = measureLine(text, font, 100);
  return w <= 0 ? maxSize : Math.min(maxSize, (maxWidth / w) * 100);
}

/** Width of a horizontal chord through a circle of radius r at vertical distance dy from its centre. */
export const chord = (r: number, dy: number) => (Math.abs(dy) >= r ? 0 : 2 * Math.sqrt(r * r - dy * dy));

/**
 * Size a line so it sits INSIDE a circle (a ring, a lens, a badge): the line's box, from `top`
 * to top + lineHeight*size, must fit the chord at its farthest edge, minus padding.
 * Solved by bisection because the chord depends on the size.
 */
export function fitInCircle(text: string, font: FontSpec, opts: { top: number; cy: number; r: number; maxSize: number; lineHeight?: number; pad?: number }) {
  const { top, cy, r, maxSize, lineHeight = 0.92, pad = 0.84 } = opts;
  const fits = (s: number) => {
    const far = Math.max(Math.abs(top - cy), Math.abs(top + lineHeight * s - cy));
    return measureLine(text, font, s) <= chord(r, far) * pad;
  };
  if (fits(maxSize)) return maxSize;
  let lo = 4;
  let hi = maxSize;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

// ─────────────────────────────────────────────── ink-based stacking

/** Metrics per 1px of font size: cap height, and the font ascent/descent CSS uses for the line box. */
export function inkMetrics(font: FontSpec) {
  if (typeof document === "undefined") return { cap: 0.7, asc: 0.95, desc: 0.25 };
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return { cap: 0.7, asc: 0.95, desc: 0.25 };
  measureCtx.font = `${font.style ?? "normal"} ${font.weight ?? 400} 100px ${font.family}`;
  const m = measureCtx.measureText("H");
  return { cap: m.actualBoundingBoxAscent / 100, asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100 };
}

/**
 * One item in a stack. `gap` is the INK gap above this item, in multiples of a cap height (the
 * line above for lockup/line/label gaps; the larger of the two lines for group/section gaps) (spacing tokens below). Text items are measured; `block` items (a wheel,
 * a button row, a logo) give their own ink size in px.
 */
export type StackItem = {
  text?: string;
  font?: FontSpec;
  maxSize?: number;
  lineHeight?: number;
  gap?: number;
  /** "max": scale this gap by the larger cap of the two lines even below GAP.group (an eyebrow above a big headline). */
  scaleBy?: "above" | "max";
  block?: { w: number; h: number };
};
export type StackPlaced = { size: number; top: number; inkTop: number; baseline: number; cap: number; lineHeight: number };

/** Ink-gap tokens, in cap heights of the line above. Tight lockups < label < group: keep the contrast. */
export const GAP = { lockup: 0.22, eyebrow: 0.3, line: 0.42, label: 0.6, group: 1.5, section: 2.4 };

/**
 * Lay out a vertical stack by INK, not line boxes: gaps run cap-bottom (baseline) to next cap-top,
 * the block is centred on its ink at `cy` (nudged up 3% of the first cap for optical centre), and
 * when `r` is given every text line is shrunk until its ink fits the circle's chord at its height
 * with `pad` cap heights of clear space each side. Returns CSS `top` per item for absolute layout.
 */
export function layoutStack(items: StackItem[], opts: { cy: number; r?: number; maxWidth?: number; pad?: number; optical?: number }): StackPlaced[] {
  const { cy, r, maxWidth = Infinity, pad = 0.5, optical = 0.03 } = opts;
  const metrics = items.map((it) => (it.text && it.font ? inkMetrics(it.font) : null));
  const widths100 = items.map((it) => (it.text && it.font ? measureLine(it.text, it.font, 100) : 0));
  const sizes = items.map((it) => it.maxSize ?? 100);
  let placed: StackPlaced[] = [];
  for (let pass = 0; pass < 8; pass++) {
    const caps = items.map((it, i) => (metrics[i] ? metrics[i]!.cap * sizes[i] : it.block!.h));
    // A gap scales with the LARGER cap of the two lines it separates, so a big headline under a
    // small label still gets real separation; blocks count as half their height.
    const capOf = (i: number) => (metrics[i] ? caps[i] : caps[i] * 0.5);
    const gaps = items.map((it, i) => (i === 0 ? 0 : (it.gap ?? GAP.line) * Math.max(capOf(i - 1), it.scaleBy !== "max" && it.gap !== undefined && it.gap < GAP.group ? 0 : capOf(i))));
    const total = caps.reduce((a, c) => a + c, 0) + gaps.reduce((a, g) => a + g, 0);
    let y = cy - total / 2 - optical * caps[0];
    placed = items.map((it, i) => {
      y += gaps[i];
      const inkTop = y;
      const baseline = y + caps[i];
      y = baseline;
      const lh = it.lineHeight ?? 1;
      const m = metrics[i];
      const top = m ? baseline - ((lh * sizes[i] - (m.asc + m.desc) * sizes[i]) / 2 + m.asc * sizes[i]) : inkTop;
      return { size: sizes[i], top, inkTop, baseline, cap: caps[i], lineHeight: lh };
    });
    let changed = false;
    items.forEach((it, i) => {
      if (!metrics[i]) return;
      const far = r !== undefined ? Math.max(Math.abs(placed[i].inkTop - cy), Math.abs(placed[i].baseline - cy)) : 0;
      const avail = Math.min(maxWidth, r !== undefined ? chord(r, far) : Infinity) - 2 * pad * caps[i];
      const fit = Math.max(4, Math.min(it.maxSize ?? 100, (avail / widths100[i]) * 100));
      if (Math.abs(fit - sizes[i]) > 0.25) changed = true;
      sizes[i] = Math.min(sizes[i], fit);
    });
    if (!changed) break;
  }
  return placed;
}
