import React from "react";
import { Easing, interpolate, useCurrentFrame } from "@perplex/frames";

/** Deterministic PRNG (mulberry32) so generative art renders identically every time. */
export function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

/** 0 -> 1 over [start, start + dur] frames with an expo-ish ease-out. */
export function progress(frame: number, start: number, dur: number, easing = easeOut) {
  return interpolate(frame, [start, start + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
}

export const FONT = {
  serif: '"Instrument Serif", Georgia, serif',
  display: '"Inter Tight", "Inter", sans-serif',
  sans: '"Inter", sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
};

/** Animated film grain via SVG turbulence; the seed changes every 2 frames. */
export const Grain: React.FC<{ opacity?: number; blend?: React.CSSProperties["mixBlendMode"] }> = ({
  opacity = 0.12,
  blend = "overlay",
}) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 97;
  return (
    <svg
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity, mixBlendMode: blend, pointerEvents: "none" }}
    >
      <filter id={`grain-${seed}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#grain-${seed})`} />
    </svg>
  );
};

/** Reveal text word-by-word with a vertical mask slide. */
export const WordRise: React.FC<{
  text: string;
  start: number;
  stagger?: number;
  dur?: number;
  style?: React.CSSProperties;
  accentWord?: string;
  accentStyle?: React.CSSProperties;
}> = ({ text, start, stagger = 4, dur = 18, style, accentWord, accentStyle }) => {
  const frame = useCurrentFrame();
  const words = text.split(" ");
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: "0.24em", ...style }}>
      {words.map((w, i) => {
        const p = progress(frame, start + i * stagger, dur);
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: "0.08em" }}>
            <span
              style={{
                display: "inline-block",
                transform: `translateY(${(1 - p) * 105}%)`,
                ...(accentWord && w === accentWord ? accentStyle : null),
              }}
            >
              {w}
            </span>
          </span>
        );
      })}
    </div>
  );
};
