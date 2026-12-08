import React from "react";
import { AbsoluteFill, Audio, Easing, interpolateColors, staticFile, useCurrentFrame } from "@perplex/frames";
import { FONT, Grain, prng } from "./shared";
import { blurIn, EASE, type FontSpec, GAP, inkUp, layoutStack, ramp, slotRoll, type StackPlaced, useTime } from "../studio/motion";

/**
 * NINTH ROOM: fictional contemporary gallery (energy dial: editorial).
 * Exhibition: "Quiet Structures", new work by Mara Ilves (fictional), 12 Feb to 28 Mar, free entry.
 * Use case: the gallery's three-poster series (print and 4:5 feed) plus a 9:16 Instagram Story teaser.
 * Each artwork is generative and seeded, so a seed always prints the same work.
 *
 * Teaser shot plan (90 BPM, one beat = 20 frames, 15 beats = 10s)
 *   0-4    Arcs builds cell by cell (each quarter-ring turns into place); "Quiet Structures" focuses in.
 *   4      seam  zoom INTO the red quarter-disc until red fills the frame...
 *   4-8    ...and the red contracts into Field's attractor; the line field grows outward from it.
 *          The work title slot-rolls Arcs -> Field.
 *   8      seam  the red dot drops under gravity, turns paper, and lands as Stack's highlighted bar
 *          while the ground floods ink -> red; the bars rise left to right. Title rolls to Stack.
 *   11     seam  hard cut on the landing beat to the end card (paper): what, who, when, how to book.
 *   11-15  holds 2.7s.
 */
const N = { paper: "#EEEBE4", ink: "#121212", red: "#E8402A" };

const SERIF: FontSpec = { family: FONT.serif, weight: 400, letterSpacingEm: -0.015 };
const SANS: FontSpec = { family: FONT.sans, weight: 500 };
const MONO: FontSpec = { family: FONT.mono, weight: 500, letterSpacingEm: 0.12 };

// ─────────────────────────────────────────────── the three works (w x h, progress t 0..1)

type ArtProps = { w: number; h: number; t: number; fg: string; hi: string };

function arcsCell(w: number) {
  const c = w / 6;
  return { c, x: 4 * c, y: 1 * c };
}

const Arcs: React.FC<ArtProps & { stroke?: number }> = ({ w, h, t, fg, hi, stroke = 5 }) => {
  const rnd = prng(9);
  const { c } = arcsCell(w);
  const cols = 6;
  const rows = Math.round(h / c);
  const cells = [];
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const rot = Math.floor(rnd() * 4) * 90;
      const rings = 2 + Math.floor(rnd() * 3);
      const isHi = gx === 4 && gy === 1;
      // each cell turns into place a quarter turn, staggered along the diagonal
      const delay = (gx + gy) / (cols + rows);
      const p = EASE.arrive(Math.max(0, Math.min(1, (t - delay * 0.55) / 0.45)));
      if (p <= 0) continue;
      const spin = (1 - p) * -90;
      cells.push(
        <g key={`${gx}-${gy}`} transform={`translate(${gx * c} ${gy * c}) rotate(${rot + spin} ${c / 2} ${c / 2})`}>
          {isHi ? <path d={`M 0 0 L ${c} 0 A ${c} ${c} 0 0 1 0 ${c} Z`} fill={hi} /> : null}
          {Array.from({ length: rings }, (_, k) => {
            const r = (c * (k + 1)) / rings;
            return <path key={k} d={`M ${r} 0 A ${r} ${r} 0 0 1 0 ${r}`} fill="none" stroke={isHi ? N.paper : fg} strokeWidth={stroke} />;
          })}
        </g>,
      );
    }
  }
  return <g>{cells}</g>;
};

export const fieldCentre = (w: number, h: number) => ({ x: w * 0.62, y: h * 0.4, r: w * 0.09 });

/** `wave`, when given, sends a slow ripple out through the lines (one full ripple per 2π). */
export const Field: React.FC<ArtProps & { circle?: boolean; stroke?: number; wave?: number }> = ({ w, h, t, fg, hi, circle = true, stroke = 3.5, wave }) => {
  const rnd = prng(42);
  const lines = [];
  const step = w / 28;
  const { x: cx, y: cy, r } = fieldCentre(w, h);
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      const dx = x - cx;
      const dy = y - cy;
      const a = Math.atan2(dy, dx) + Math.PI / 2 + Math.sin(x * (0.006 * 952) / w) * 0.6 + (rnd() - 0.5) * 0.25 + (wave === undefined ? 0 : 0.35 * Math.sin(wave - (Math.hypot(x - cx, y - cy) / w) * 9));
      const d = Math.hypot(dx, dy);
      if (d < r * 1.25) continue;
      const len = (w / 952) * (12 + Math.min(18, d * 0.03 * (952 / w)));
      const p = EASE.arrive(Math.max(0, Math.min(1, t * 1.6 - d / w)));
      if (p <= 0) continue;
      lines.push(<line key={`${x}-${y}`} x1={x - Math.cos(a) * len * p} y1={y - Math.sin(a) * len * p} x2={x + Math.cos(a) * len * p} y2={y + Math.sin(a) * len * p} stroke={fg} strokeWidth={stroke} strokeLinecap="round" />);
    }
  }
  return (
    <g>
      {lines}
      {circle ? <circle cx={cx} cy={cy} r={r} fill={hi} /> : null}
    </g>
  );
};

export function stackBars(w: number, h: number) {
  const rnd = prng(3);
  const bars: { x: number; w: number; h: number; hi: boolean }[] = [];
  let x = 0;
  let i = 0;
  const unit = w / 952;
  while (x < w - 8 * unit) {
    const bw = Math.min(w - x, (10 + Math.floor(rnd() * 5) * 14) * unit);
    const bh = h * (0.18 + 0.82 * Math.pow(rnd(), 1.4));
    bars.push({ x, w: bw - 6 * unit, h: bh, hi: i === 9 });
    x += bw;
    i++;
  }
  return bars;
}

const Stack: React.FC<ArtProps & { hideHi?: boolean }> = ({ w, h, t, fg, hi, hideHi = false }) => (
  <g>
    {stackBars(w, h).map((bar, i) => {
      const p = EASE.arrive(Math.max(0, Math.min(1, (t - (bar.x / w) * 0.5) / 0.5)));
      if (bar.hi && hideHi) return null;
      return <rect key={i} x={bar.x} y={h - bar.h * (bar.hi ? 1 : p)} width={bar.w} height={bar.h * (bar.hi ? 1 : p)} fill={bar.hi ? hi : fg} />;
    })}
  </g>
);

// ─────────────────────────────────────────────── posters (1080x1350)

const SCHEMES = [
  { bg: N.paper, fg: N.ink, hi: N.red, title: "Arcs", no: "01" },
  { bg: N.ink, fg: N.paper, hi: N.red, title: "Field", no: "02" },
  { bg: N.red, fg: N.ink, hi: N.paper, title: "Stack", no: "03" },
];
const M = 64;
const ART = { x: M, y: 150, w: 1080 - 2 * M, h: 744 };

const Line: React.FC<{ p: StackPlaced; x: number; font: FontSpec; color: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ p, x, font, color, children, style }) => (
  <div style={{ position: "absolute", left: x, top: p.top, fontFamily: font.family, fontWeight: font.weight, fontSize: p.size, lineHeight: p.lineHeight, letterSpacing: `${font.letterSpacingEm ?? 0}em`, color, whiteSpace: "nowrap", ...style }}>
    {children}
  </div>
);

export const NinthRoomPoster: React.FC<{ index: 0 | 1 | 2 }> = ({ index }) => {
  const frame = useCurrentFrame();
  const t = ramp(frame, 0, 75, EASE.linear);
  const s = SCHEMES[index];
  const Art = [Arcs, Field, Stack][index];
  const L = layoutStack(
    [
      { text: "Quiet Structures", font: { ...SERIF, style: "italic" }, maxSize: 104, lineHeight: 1 },
      { text: "New work by Mara Ilves", font: SANS, maxSize: 34, lineHeight: 1.1, gap: GAP.label, scaleBy: "max" },
    ],
    { cy: 1040, maxWidth: 600 },
  );
  const mono = { fontFamily: FONT.mono, fontWeight: 500, fontSize: 26, letterSpacing: "0.1em", lineHeight: 1.5 } as const;
  return (
    <AbsoluteFill style={{ background: s.bg, color: s.fg, overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 52, left: M, right: M, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontFamily: FONT.serif, fontSize: 56, letterSpacing: "-0.01em" }}>
          Ninth <span style={{ fontStyle: "italic" }}>Room</span>
        </span>
        <span style={mono}>
          WORK {s.no} · {s.title.toUpperCase()}
        </span>
      </div>
      <svg width={ART.w} height={ART.h} style={{ position: "absolute", left: ART.x, top: ART.y, overflow: "hidden" }}>
        <Art w={ART.w} h={ART.h} t={t} fg={s.fg} hi={s.hi} />
      </svg>
      <div style={{ position: "absolute", left: M, right: M, top: ART.y + ART.h + 36, borderTop: `2px solid ${s.fg}` }} />
      <Line p={L[0]} x={M - 4} font={SERIF} color={s.fg} style={{ fontStyle: "italic" }}>
        Quiet Structures<span style={{ color: s.hi }}>.</span>
      </Line>
      <Line p={L[1]} x={M} font={SANS} color={s.fg}>New work by Mara Ilves</Line>
      <div style={{ position: "absolute", right: M, top: L[0].inkTop - 6, textAlign: "right", ...mono }}>
        12 FEB TO 28 MAR
        <br />
        LEVEL 2, ROOM 9
        <br />
        FREE ENTRY
      </div>
      <div style={{ position: "absolute", left: M, right: M, bottom: M - 6, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ height: 76, padding: "0 36px", borderRadius: 38, background: s.fg, color: s.bg, fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, display: "flex", alignItems: "center" }}>Book a free slot</span>
        <span style={mono}>LINK IN BIO</span>
      </div>
      <Grain opacity={0.12} blend={index === 1 ? "screen" : "multiply"} />
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── 9:16 Story teaser

const BEAT = 20;
const b = (n: number) => Math.round(n * BEAT);
export const NINTH_FRAMES = b(15);
const W = 1080;
const STAGE = { x: 200, y: 400, s: 680 };
const TITLES = ["Arcs.", "Field.", "Stack."];

export const NinthRoomTeaser: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();
  const S = STAGE.s;
  const END = b(11);

  // ground: paper (Arcs) -> red fill during the dive -> ink (Field) -> red (Stack) -> paper (end)
  const dive = ramp(t, b(4) - 10, 10, Easing.in(Easing.poly(3)));
  const contract = ramp(t, b(4), 16, EASE.arrive);
  const flood = ramp(t, b(8), 14, EASE.travel);
  let ground = N.paper;
  if (t >= b(4) && t < b(8)) ground = N.ink;
  if (t >= b(8)) ground = interpolateColors(flood, [0, 1], [N.ink, N.red]);
  if (t >= END) ground = N.paper;
  // through the ink -> red flood the text holds paper, which contrasts with BOTH ends; flipping or
  // interpolating it crosses the ground's colour mid-flood and the type disappears for frames
  const fg = t < b(4) ? N.ink : N.paper;

  // the red quarter-disc of Arcs: dive towards its centre
  const cell = arcsCell(S);
  const hcx = STAGE.x + cell.x + cell.c * 0.32;
  const hcy = STAGE.y + cell.y + cell.c * 0.32;
  const diveScale = Math.exp(Math.log(14) * dive);

  // Field's attractor in frame coordinates
  const fc = fieldCentre(S, S);
  const fx = STAGE.x + fc.x;
  const fy = STAGE.y + fc.y;
  const bigR = 1400;
  const r = t < b(4) ? 0 : bigR + (fc.r - bigR) * contract;

  // the drop: the dot falls to Stack's highlighted bar and becomes it
  const hiBar = stackBars(S, S).find((x) => x.hi)!;
  const barX = STAGE.x + hiBar.x;
  const barY = STAGE.y + S - hiBar.h;
  const drop = ramp(t, b(8) - 2, 16, Easing.in(Easing.poly(2)));
  const morph = ramp(t, b(8) + 12, 10, EASE.arrive);
  const dotX = fx + (barX + hiBar.w / 2 - fx) * drop;
  const dotY = fy + (STAGE.y + S - fc.r - fy) * drop;

  const titleRoll = slotRoll(t, [b(4) + 6, b(8) + 10], 12);
  const arcsT = ramp(t, -8, b(3.5), EASE.linear);
  const fieldT = ramp(t, b(4) + 8, b(3.2), EASE.linear);
  const stackT = ramp(t, b(8) + 14, b(2.4), EASE.linear);

  const head = layoutStack([{ text: "Quiet Structures", font: { ...SERIF, style: "italic" }, maxSize: 96, lineHeight: 1 }], { cy: 316 });
  const hb = blurIn(t, 2, 8, 10);

  return (
    <AbsoluteFill style={{ background: ground, overflow: "hidden" }}>
      {t < END ? (
        <>
          {/* header: the exhibition, always on screen */}
          <Line p={head[0]} x={0} font={SERIF} color={fg} style={{ width: W, textAlign: "center", fontStyle: "italic", filter: hb.filter, opacity: 0.3 + 0.7 * hb.opacity }}>
            Quiet Structures
          </Line>
          <div style={{ position: "absolute", left: 0, right: 0, top: 1150, textAlign: "center", fontFamily: FONT.mono, fontWeight: 500, fontSize: 28, letterSpacing: "0.12em", color: fg, opacity: 0.75 }}>
            MARA ILVES · NINTH ROOM
          </div>
          {/* work title slot */}
          <div style={{ position: "absolute", left: 0, right: 0, top: 1196, height: 112, overflow: "hidden" }}>
            {TITLES.map((title, i) => {
              const d = i - titleRoll;
              return (
                <div key={title} style={{ position: "absolute", left: 0, right: 0, top: d * 112, textAlign: "center", fontFamily: FONT.serif, fontStyle: "italic", fontSize: 96, lineHeight: "112px", color: fg, opacity: 1 - Math.min(1, Math.abs(d)) * 0.8, filter: Math.abs(d) > 0.02 ? `blur(${Math.min(6, Math.abs(d) * 8)}px)` : undefined }}>
                  {title}
                </div>
              );
            })}
          </div>

          {/* 1. Arcs, then the dive into its red cell */}
          {t < b(4) ? (
            <div style={{ position: "absolute", inset: 0, transformOrigin: `${hcx}px ${hcy}px`, transform: `scale(${diveScale})` }}>
              <svg width={S} height={S} style={{ position: "absolute", left: STAGE.x, top: STAGE.y, overflow: "visible" }}>
                <Arcs w={S} h={S} t={arcsT} fg={N.ink} hi={N.red} stroke={4} />
              </svg>
            </div>
          ) : null}

          {/* 2. Field grows around the contracting red */}
          {t >= b(4) && t < b(8) + 14 ? (
            <svg width={S} height={S} style={{ position: "absolute", left: STAGE.x, top: STAGE.y, overflow: "visible", opacity: t < b(8) ? 1 : 1 - ramp(t, b(8), 10, EASE.linear) }}>
              <Field w={S} h={S} t={fieldT} fg={N.paper} hi={N.red} circle={false} stroke={3} />
            </svg>
          ) : null}

          {/* 3. Stack rises on the red ground */}
          {t >= b(8) + 10 ? (
            <svg width={S} height={S} style={{ position: "absolute", left: STAGE.x, top: STAGE.y, overflow: "visible" }}>
              <Stack w={S} h={S} t={stackT} fg={N.ink} hi={N.paper} hideHi />
            </svg>
          ) : null}

          {/* the red: frame-filling -> attractor -> falling dot -> paper bar */}
          {t >= b(4) && t < b(8) - 2 ? <div style={{ position: "absolute", left: fx - r, top: fy - r, width: 2 * r, height: 2 * r, borderRadius: r, background: N.red }} /> : null}
          {t >= b(8) - 2 ? (
            <div
              style={{
                position: "absolute",
                left: dotX - fc.r + (barX - (dotX - fc.r)) * morph,
                top: dotY - fc.r + (barY - (dotY - fc.r)) * morph,
                width: 2 * fc.r + (hiBar.w - 2 * fc.r) * morph,
                height: 2 * fc.r + (hiBar.h - 2 * fc.r) * morph,
                borderRadius: fc.r * (1 - morph),
                background: interpolateColors(drop, [0, 1], [N.red, N.paper]),
              }}
            />
          ) : null}
        </>
      ) : (
        <EndCard t={t - END} />
      )}
      <Grain opacity={0.1} blend={t >= b(4) && t < b(8) ? "screen" : "multiply"} />
      {muted ? null : <Audio src={staticFile("showcase/ninth/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};

const EndCard: React.FC<{ t: number }> = ({ t }) => {
  const L = layoutStack(
    [
      { text: "Ninth Room presents", font: MONO, maxSize: 28, lineHeight: 1 },
      { text: "Quiet", font: { ...SERIF, style: "italic" }, maxSize: 190, lineHeight: 1, gap: GAP.eyebrow, scaleBy: "max" },
      { text: "Structures.", font: { ...SERIF, style: "italic" }, maxSize: 190, lineHeight: 1, gap: GAP.lockup },
      { text: "New work by Mara Ilves", font: SANS, maxSize: 42, lineHeight: 1.1, gap: GAP.label },
      { text: "12 FEB TO 28 MAR · LEVEL 2 · FREE", font: MONO, maxSize: 28, lineHeight: 1, gap: GAP.label },
      { block: { w: 620, h: 112 }, gap: GAP.group },
    ],
    { cy: 770, maxWidth: 800 },
  );
  const title = blurIn(t, 0, 8, 12);
  const sub = inkUp(t, 10, 6);
  const cta = ramp(t, 18, 10, EASE.arrive);
  const ink = (o: number) => `rgba(18,18,18,${o})`;
  const centre: React.CSSProperties = { width: W, textAlign: "center" };
  return (
    <>
      <Line p={L[0]} x={0} font={MONO} color={ink(0.3 + 0.6 * sub)} style={{ ...centre, paddingLeft: "0.12em" }}>NINTH ROOM PRESENTS</Line>
      <Line p={L[1]} x={0} font={SERIF} color={N.ink} style={{ ...centre, fontStyle: "italic", filter: title.filter, opacity: 0.3 + 0.7 * title.opacity }}>Quiet</Line>
      <Line p={L[2]} x={0} font={SERIF} color={N.ink} style={{ ...centre, fontStyle: "italic", filter: title.filter, opacity: 0.3 + 0.7 * title.opacity }}>
        Structures<span style={{ color: N.red }}>.</span>
      </Line>
      <Line p={L[3]} x={0} font={SANS} color={ink(0.3 + 0.7 * sub)} style={centre}>New work by Mara Ilves</Line>
      <Line p={L[4]} x={0} font={MONO} color={ink(0.3 + 0.55 * sub)} style={{ ...centre, paddingLeft: "0.12em" }}>12 FEB TO 28 MAR · LEVEL 2 · FREE</Line>
      {t >= 18 ? (
        <div style={{ position: "absolute", left: W / 2 - 310, top: L[5].inkTop, width: 620, height: 112, borderRadius: 56, background: N.ink, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${0.94 + 0.06 * cta})` }}>
          <span style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 38, color: N.paper }}>Book a free slot · link in bio</span>
        </div>
      ) : null}
    </>
  );
};
