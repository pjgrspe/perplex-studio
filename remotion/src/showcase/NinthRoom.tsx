import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FONT, Grain, prng, progress } from "./shared";

/**
 * NINTH ROOM — fictional gallery (energy dial: editorial).
 * A three-poster exhibition series on one Swiss grid; each artwork is generative and seeded,
 * so the same seed always prints the same poster.
 */
const N = { paper: "#EEEBE4", ink: "#121212", red: "#E8402A" };

const SCHEMES = [
  { bg: N.paper, fg: N.ink, hi: N.red, title: "Arcs", no: "01" },
  { bg: N.ink, fg: N.paper, hi: N.red, title: "Field", no: "02" },
  { bg: N.red, fg: N.ink, hi: N.paper, title: "Stack", no: "03" },
];

const ART = { x: 64, y: 150, s: 952 };

const Arcs: React.FC<{ fg: string; hi: string; t: number }> = ({ fg, hi, t }) => {
  const rnd = prng(9);
  const n = 6;
  const c = ART.s / n;
  const cells = [];
  for (let gy = 0; gy < n; gy++) {
    for (let gx = 0; gx < n; gx++) {
      const rot = Math.floor(rnd() * 4) * 90;
      const rings = 2 + Math.floor(rnd() * 3);
      const isHi = gx === 4 && gy === 1;
      const delay = (gx + gy) / (2 * n);
      const p = Math.max(0, Math.min(1, (t - delay * 0.6) / 0.4));
      const spin = (1 - p) * -90;
      cells.push(
        <g key={`${gx}-${gy}`} transform={`translate(${gx * c} ${gy * c}) rotate(${rot + spin} ${c / 2} ${c / 2})`} opacity={p}>
          {isHi ? <path d={`M 0 0 L ${c} 0 A ${c} ${c} 0 0 1 0 ${c} Z`} fill={hi} /> : null}
          {Array.from({ length: rings }, (_, k) => {
            const r = (c * (k + 1)) / rings;
            return <path key={k} d={`M ${r} 0 A ${r} ${r} 0 0 1 0 ${r}`} fill="none" stroke={isHi ? N.paper : fg} strokeWidth={5} />;
          })}
        </g>
      );
    }
  }
  return <g>{cells}</g>;
};

const Field: React.FC<{ fg: string; hi: string; t: number }> = ({ fg, hi, t }) => {
  const rnd = prng(42);
  const lines = [];
  const step = 34;
  const cx = ART.s * 0.62;
  const cy = ART.s * 0.4;
  for (let y = step / 2; y < ART.s; y += step) {
    for (let x = step / 2; x < ART.s; x += step) {
      // angle field swirling around an off-center attractor
      const dx = x - cx;
      const dy = y - cy;
      const a = Math.atan2(dy, dx) + Math.PI / 2 + Math.sin(x * 0.006) * 0.6 + (rnd() - 0.5) * 0.25;
      const d = Math.hypot(dx, dy);
      const len = 12 + Math.min(18, d * 0.03);
      const p = Math.max(0, Math.min(1, t * 1.6 - d / ART.s));
      lines.push(
        <line
          key={`${x}-${y}`}
          x1={x - Math.cos(a) * len * p}
          y1={y - Math.sin(a) * len * p}
          x2={x + Math.cos(a) * len * p}
          y2={y + Math.sin(a) * len * p}
          stroke={fg}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      );
    }
  }
  return (
    <g>
      {lines}
      <circle cx={cx} cy={cy} r={86 * Math.min(1, t * 2)} fill={hi} />
    </g>
  );
};

const Stack: React.FC<{ fg: string; hi: string; t: number }> = ({ fg, hi, t }) => {
  const rnd = prng(3);
  const bars = [];
  let x = 0;
  let i = 0;
  while (x < ART.s - 8) {
    const w = Math.min(ART.s - x, 10 + Math.floor(rnd() * 5) * 14);
    const h = ART.s * (0.18 + 0.82 * Math.pow(rnd(), 1.4));
    const p = Math.max(0, Math.min(1, (t - (x / ART.s) * 0.5) / 0.5));
    const isHi = i === 9;
    bars.push(<rect key={i} x={x} y={ART.s - h * p} width={w - 6} height={h * p} fill={isHi ? hi : fg} />);
    x += w;
    i++;
  }
  return <g>{bars}</g>;
};

export const NinthRoomPoster: React.FC<{ index: 0 | 1 | 2 }> = ({ index }) => {
  const frame = useCurrentFrame();
  const t = progress(frame, 0, 75);
  const s = SCHEMES[index];
  const Art = [Arcs, Field, Stack][index];
  const rule = `2px solid ${s.fg}`;
  return (
    <AbsoluteFill style={{ background: s.bg, color: s.fg, overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 56, left: 64, right: 64, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontFamily: FONT.serif, fontSize: 56, letterSpacing: "-0.01em" }}>
          Ninth <span style={{ fontStyle: "italic" }}>Room</span>
        </span>
        <span style={{ fontFamily: FONT.mono, fontSize: 20, letterSpacing: "0.16em" }}>QUIET STRUCTURES — {s.no}/03</span>
      </div>

      <svg width={ART.s} height={ART.s} style={{ position: "absolute", left: ART.x, top: ART.y, overflow: "hidden" }}>
        <Art fg={s.fg} hi={s.hi} t={t} />
      </svg>

      <div style={{ position: "absolute", left: 64, right: 64, top: 1130, borderTop: rule, display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr", paddingTop: 20 }}>
        <div style={{ fontFamily: FONT.serif, fontSize: 112, lineHeight: 0.86, letterSpacing: "-0.02em", marginTop: -6 }}>
          <span style={{ fontStyle: "italic" }}>{s.title}</span>
          <span style={{ color: s.hi }}>.</span>
        </div>
        <div style={{ fontFamily: FONT.mono, fontSize: 19, lineHeight: 1.55, letterSpacing: "0.06em", textTransform: "uppercase" }}>
          Works by
          <br />
          Mara Ilves
          <br />
          Seed {[9, 42, 3][index]}
        </div>
        <div style={{ fontFamily: FONT.mono, fontSize: 19, lineHeight: 1.55, letterSpacing: "0.06em", textTransform: "uppercase", textAlign: "right" }}>
          12 Feb — 28 Mar
          <br />
          Level 2, Room 9
          <br />
          Free entry
        </div>
      </div>
      <Grain opacity={0.12} blend={index === 1 ? "screen" : "multiply"} />
    </AbsoluteFill>
  );
};
