import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, staticFile } from "@perplex/frames";
import { FONT, Grain } from "./shared";
import {
  blurIn,
  EASE,
  type FontSpec,
  GAP,
  inkUp,
  layoutStack,
  rackFocus,
  ramp,
  type StackPlaced,
  useTime,
  zoomThrough,
} from "../studio/motion";

/**
 * HALDEN AUDIO: fictional hardware brand (energy dial: hardware).
 * Product: the H-1 Field Synth, a portable synth and sampler. $449, preorder.
 * Every product image is a deterministic frame from templates/threejs-studio, framed with the 3D
 * camera (zoom, px/py) and, for the opening shot, playing its own pads in time with the score
 * (play=1 at 120 BPM). Pieces: a 16:9 launch film and two 4:5 preorder posters.
 *
 * Film shot plan (120 BPM, one beat = 15 frames, 30 beats = 15s)
 *   0-6    macro: the H-1 plays itself; "HALDEN H-1 · FIELD SYNTH" + "Sound you can hold." focus in.
 *   6      seam  rack focus: same product, new state.
 *   6-16   turntable: four specs land on the beat; each lights its part on the device
 *          (pads, encoders, screen), so the copy points at the hardware.
 *   16     seam  zoom-through into the light world (same Z sign both sides).
 *   16-21  top view on bone: "Machined from one block." CAD dimension lines draw round the chassis.
 *   21     seam  pull: the end card retracts into place.
 *   21-30  end: HALDEN, H-1 Field Synth, $449, Preorder now. Holds 4.5s.
 */
const H = {
  graphite: "#101214",
  amber: "#F2A93B",
  bone: "#E7E3DA",
  signal: "#FF4F1A",
  ink: "#141414",
  steel: "#8B8F96",
  rule: "#2A2D33",
  ruleLight: "#CFCAC0",
  inkMuted: "#5F5B54",
};
const asset = (f: string) => staticFile(`showcase/halden/${f}`);
const BEAT = 15;
const b = (n: number) => Math.round(n * BEAT);
export const HALDEN_FRAMES = b(30);

const DISPLAY: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: -0.035 };
const SERIF: FontSpec = { family: FONT.serif, weight: 400, letterSpacingEm: -0.01 };
const SANS: FontSpec = { family: FONT.sans, weight: 500 };
const MONO: FontSpec = { family: FONT.mono, weight: 500, letterSpacingEm: 0.14 };

const SPECS = [
  { n: "8", label: "velocity pads", at: b(7) },
  { n: "4", label: "macro encoders", at: b(9.25) },
  { n: "60 s", label: "sample memory", at: b(11.5) },
  { n: "14 h", label: "battery", at: b(13.75) },
];

/** A line of type placed by layoutStack, left-aligned at x. */
const Text: React.FC<{ p: StackPlaced; x: number; font: FontSpec; color: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ p, x, font, color, children, style }) => (
  <div style={{ position: "absolute", left: x, top: p.top, fontFamily: font.family, fontWeight: font.weight, fontSize: p.size, lineHeight: p.lineHeight, letterSpacing: `${font.letterSpacingEm ?? 0}em`, color, whiteSpace: "nowrap", ...style }}>
    {children}
  </div>
);

// ─────────────────────────────────────────────── film scenes

const X = 192; // 10% title-safe inset at 1920

const PlayScene: React.FC<{ t: number }> = ({ t }) => {
  const L = layoutStack(
    [
      { text: "HALDEN H-1 · FIELD SYNTH", font: MONO, maxSize: 28, lineHeight: 1 },
      { text: "Sound you", font: SERIF, maxSize: 168, lineHeight: 1, gap: GAP.eyebrow, scaleBy: "max" },
      { text: "can hold.", font: SERIF, maxSize: 168, lineHeight: 1, gap: GAP.line },
    ],
    { cy: 540, maxWidth: 760 },
  );
  const words = [
    { w: "Sound", line: 1, at: 2 },
    { w: "you", line: 1, at: 5 },
    { w: "can", line: 2, at: 8 },
    { w: "hold.", line: 2, at: 12 },
  ];
  return (
    <>
      <OffthreadVideo src={asset("play.mp4")} muted style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(16,18,20,0.9) 0%, rgba(16,18,20,0.7) 28%, rgba(16,18,20,0) 46%)" }} />
      <Text p={L[0]} x={X} font={MONO} color={H.amber}>HALDEN H-1 · FIELD SYNTH</Text>
      {[1, 2].map((line) => (
        <Text key={line} p={L[line]} x={X - 6} font={SERIF} color={H.bone}>
          {words
            .filter((w) => w.line === line)
            .map((w, i, arr) => {
              const bi = blurIn(t, w.at, 6, 10);
              const accent = w.w === "hold.";
              return (
                <span key={w.w} style={{ display: "inline-block", whiteSpace: "pre", opacity: t >= w.at ? 0.3 + 0.7 * bi.opacity : 0, filter: bi.filter, fontStyle: accent ? "italic" : "normal", color: accent ? H.amber : H.bone }}>
                  {w.w}
                  {i < arr.length - 1 ? " " : ""}
                </span>
              );
            })}
        </Text>
      ))}
    </>
  );
};

const SpecScene: React.FC<{ t: number }> = ({ t }) => {
  const rowH = 150;
  const top0 = 540 - (SPECS.length * rowH) / 2;
  const active = SPECS.reduce((a, s, i) => (t >= s.at ? i : a), -1);
  return (
    <>
      <OffthreadVideo src={asset("specs.mp4")} muted style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(16,18,20,0.9) 0%, rgba(16,18,20,0.7) 28%, rgba(16,18,20,0) 46%)" }} />
      {SPECS.map((s, i) => {
        if (t < s.at) return null;
        const p = ramp(t, s.at, 6, EASE.arriveHard);
        const on = i === active;
        const dim = on ? 1 : 0.38;
        return (
          <div key={s.label} style={{ position: "absolute", left: X, top: top0 + i * rowH, height: rowH, display: "flex", alignItems: "center", gap: 36, transform: `translateX(${-28 * (1 - p)}px)` }}>
            <div style={{ width: 8, height: 92, background: on ? H.amber : "transparent" }} />
            <div style={{ width: 196, fontFamily: DISPLAY.family, fontWeight: 700, fontSize: 104, letterSpacing: "-0.035em", lineHeight: 1, color: on ? H.amber : H.bone, opacity: dim }}>{s.n}</div>
            <div style={{ fontFamily: SANS.family, fontWeight: 500, fontSize: 44, color: H.bone, opacity: dim }}>{s.label}</div>
          </div>
        );
      })}
    </>
  );
};

/** Chassis bounds in top.jpg (measured from the capture), for the dimension lines. */
const BOX = { x0: 346, y0: 370, x1: 1076, y1: 724 };

const MachinedScene: React.FC<{ t: number }> = ({ t }) => {
  const right = BOX.x0 > 960; // text goes on the side the product leaves free
  const tx = right ? X : BOX.x1 + 140;
  const L = layoutStack(
    [
      { text: "Machined from", font: SERIF, maxSize: 132, lineHeight: 1 },
      { text: "one block.", font: SERIF, maxSize: 132, lineHeight: 1, gap: GAP.line },
      { text: "6061 ALUMINUM · 1.1 KG", font: MONO, maxSize: 28, lineHeight: 1, gap: GAP.label, scaleBy: "max" },
    ],
    { cy: 540, maxWidth: 1920 - tx - X },
  );
  const dw = ramp(t, b(17), 22, EASE.travel);
  const dh = ramp(t, b(18), 22, EASE.travel);
  const lab = (at: number) => inkUp(t, at, 6);
  const w = BOX.x1 - BOX.x0;
  const h = BOX.y1 - BOX.y0;
  const yDim = BOX.y1 + 64;
  const xDim = right ? BOX.x1 + 64 : BOX.x0 - 64; // the height dimension sits on the OUTER side, away from the type
  const ink = "rgba(20,20,20,0.7)";
  const mono = { fontFamily: FONT.mono, fontWeight: 500, fontSize: 28, letterSpacing: "0.14em" } as const;
  const words = (s: string, at: number) =>
    s.split(" ").map((w2, i, arr) => {
      const bi = blurIn(t, at + i * 3, 6, 10);
      const accent = w2 === "block.";
      return (
        <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: t >= at + i * 3 ? 0.3 + 0.7 * bi.opacity : 0, filter: bi.filter, fontStyle: accent ? "italic" : "normal", color: accent ? H.signal : H.ink }}>
          {w2}
          {i < arr.length - 1 ? " " : ""}
        </span>
      );
    });
  return (
    <>
      <Img src={asset("top.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <g stroke={ink} strokeWidth={2.5} fill="none">
          <line x1={BOX.x0} x2={BOX.x0} y1={BOX.y1 + 24} y2={yDim + 20} opacity={dw > 0 ? 1 : 0} />
          <line x1={BOX.x1} x2={BOX.x1} y1={BOX.y1 + 24} y2={yDim + 20} opacity={dw > 0 ? 1 : 0} />
          <line x1={BOX.x0 + w / 2 - (w / 2) * dw} x2={BOX.x0 + w / 2 + (w / 2) * dw} y1={yDim} y2={yDim} />
          <line y1={BOX.y0} y2={BOX.y0} x1={right ? BOX.x1 + 24 : BOX.x0 - 24} x2={right ? xDim + 20 : xDim - 20} opacity={dh > 0 ? 1 : 0} />
          <line y1={BOX.y1} y2={BOX.y1} x1={right ? BOX.x1 + 24 : BOX.x0 - 24} x2={right ? xDim + 20 : xDim - 20} opacity={dh > 0 ? 1 : 0} />
          <line x1={xDim} x2={xDim} y1={BOX.y0 + h / 2 - (h / 2) * dh} y2={BOX.y0 + h / 2 + (h / 2) * dh} />
        </g>
      </svg>
      <div style={{ position: "absolute", left: BOX.x0, width: w, top: yDim + 22, textAlign: "center", ...mono, color: `rgba(20,20,20,${0.25 + 0.6 * lab(b(17) + 18)})` }}>285 MM</div>
      <div style={{ position: "absolute", top: BOX.y0 + h / 2 - 18, ...(right ? { left: xDim + 22 } : { right: 1920 - xDim + 22 }), ...mono, color: `rgba(20,20,20,${0.25 + 0.6 * lab(b(18) + 18)})` }}>145 MM</div>
      <Text p={L[0]} x={tx - 4} font={SERIF} color={H.ink}>{words("Machined from", b(16) + 6)}</Text>
      <Text p={L[1]} x={tx - 4} font={SERIF} color={H.ink}>{words("one block.", b(16) + 12)}</Text>
      <Text p={L[2]} x={tx} font={MONO} color={`rgba(20,20,20,${0.25 + 0.6 * lab(b(17))})`}>6061 ALUMINUM · 1.1 KG</Text>
    </>
  );
};

const EndScene: React.FC<{ t: number }> = ({ t }) => {
  const L = layoutStack(
    [
      { text: "HALDEN", font: DISPLAY, maxSize: 168, lineHeight: 1 },
      { text: "H-1 Field Synth", font: { ...SERIF, style: "italic" }, maxSize: 84, lineHeight: 1, gap: GAP.label },
      { block: { w: 560, h: 104 }, gap: GAP.group },
      { text: "SHIPS IN MARCH · 30-DAY RETURNS", font: MONO, maxSize: 26, lineHeight: 1, gap: GAP.label },
    ],
    { cy: 540, maxWidth: 820 },
  );
  const at = b(21);
  const wm = blurIn(t, at + 4, 6, 10);
  const name = inkUp(t, at + 10, 6);
  const cta = ramp(t, at + 16, 10, EASE.arrive);
  const foot = inkUp(t, at + 24, 6);
  return (
    <>
      <Img src={asset("end.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <Text p={L[0]} x={X - 8} font={DISPLAY} color={H.ink} style={{ filter: wm.filter, opacity: 0.3 + 0.7 * wm.opacity }}>HALDEN</Text>
      <Text p={L[1]} x={X} font={SERIF} color={`rgba(255,79,26,${0.3 + 0.7 * name})`} style={{ fontStyle: "italic" }}>H-1 Field Synth</Text>
      {t >= at + 16 ? (
        <div style={{ position: "absolute", left: X, top: L[2].inkTop, height: 104, display: "flex", alignItems: "center", gap: 36, transform: `scale(${0.95 + 0.05 * cta})`, transformOrigin: "0 50%" }}>
          <span style={{ fontFamily: DISPLAY.family, fontWeight: 700, fontSize: 76, letterSpacing: "-0.03em", color: H.ink }}>$449</span>
          <span style={{ height: 96, padding: "0 44px", borderRadius: 48, background: H.ink, color: H.bone, fontFamily: FONT.sans, fontWeight: 600, fontSize: 36, display: "flex", alignItems: "center" }}>Preorder now</span>
        </div>
      ) : null}
      <Text p={L[3]} x={X} font={MONO} color={`rgba(20,20,20,${0.25 + 0.55 * foot})`}>SHIPS IN MARCH · 30-DAY RETURNS</Text>
    </>
  );
};

export const HaldenFilm: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();
  const rf = rackFocus(t, b(6), { peak: 12, half: 7 });
  const zt = zoomThrough(t, b(16));
  const pl = zoomThrough(t, b(21), { pull: true });
  let scene: React.ReactNode;
  let style: React.CSSProperties = {};
  if (t < b(6)) {
    scene = <PlayScene t={t} />;
    style = { filter: `blur(${rf.blur}px)`, transform: `scale(${rf.scale})` };
  } else if (t < b(16)) {
    scene = <SpecScene t={t} />;
    if (t < b(7)) style = { filter: `blur(${rf.blur}px)`, transform: `scale(${rf.scale})` };
    else if (zt.side === "out" && zt.scale !== 1) style = { filter: `blur(${zt.blur}px)`, transform: `scale(${zt.scale})` };
  } else if (t < b(21)) {
    scene = <MachinedScene t={t} />;
    if (t < b(17)) style = { filter: `blur(${zt.blur}px)`, transform: `scale(${zt.scale})`, opacity: zt.opacity };
    else if (pl.side === "out" && pl.scale !== 1) style = { filter: `blur(${pl.blur}px)`, transform: `scale(${pl.scale})` };
  } else {
    scene = <EndScene t={t} />;
    if (t < b(22)) style = { filter: `blur(${pl.blur}px)`, transform: `scale(${pl.scale})`, opacity: pl.opacity };
  }
  const ground = t >= b(16) ? H.bone : H.graphite;
  return (
    <AbsoluteFill style={{ background: ground, overflow: "hidden" }}>
      {/* while the machined scene grows in (scaled below 1), its photo plate stays full-bleed behind it, so no edge shows */}
      {t >= b(16) && t < b(17) ? <Img src={asset("top.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} /> : null}
      <AbsoluteFill style={style}>{scene}</AbsoluteFill>
      <Grain opacity={0.07} />
      {muted ? null : <Audio src={staticFile("showcase/halden/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── posters (1080x1350)

const POSTER_SPECS = [
  { n: "8", label: "Velocity pads" },
  { n: "4", label: "Encoders" },
  { n: "14 h", label: "Battery" },
  { n: "1.1 kg", label: "6061 aluminum" },
];

export const HaldenPoster: React.FC<{ variant: "dark" | "light" }> = ({ variant }) => {
  const dark = variant === "dark";
  const bg = dark ? H.graphite : H.bone;
  const fg = dark ? H.bone : H.ink;
  const accent = dark ? H.amber : H.signal;
  const rule = dark ? H.rule : H.ruleLight;
  const muted = dark ? H.steel : H.inkMuted;
  const M = 64;
  const L = layoutStack(
    [
      { text: "H-1", font: { ...DISPLAY, letterSpacingEm: -0.04 }, maxSize: 300, lineHeight: 1 },
      { text: "Sound you can hold.", font: SERIF, maxSize: 76, lineHeight: 1, gap: GAP.line, scaleBy: "max" },
      { text: "A portable synth and sampler.", font: SANS, maxSize: 34, lineHeight: 1.1, gap: GAP.label },
    ],
    { cy: 372, maxWidth: 1080 - 2 * M },
  );
  return (
    <AbsoluteFill style={{ background: bg, color: fg, overflow: "hidden" }}>
      <Img src={asset(dark ? "poster-dark.jpg" : "poster-light.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <div style={{ position: "absolute", top: M - 8, left: M, right: M, display: "flex", justifyContent: "space-between", fontFamily: FONT.mono, fontWeight: 500, fontSize: 26, letterSpacing: "0.14em", paddingBottom: 18, borderBottom: `2px solid ${rule}` }}>
        <span>HALDEN AUDIO</span>
        <span>FIELD SERIES 01</span>
      </div>
      <Text p={L[0]} x={M - 10} font={DISPLAY} color={dark ? "transparent" : accent} style={{ letterSpacing: "-0.04em", WebkitTextStroke: dark ? `3px ${accent}` : undefined }}>H-1</Text>
      <Text p={L[1]} x={M} font={SERIF} color={fg}>
        Sound you can <span style={{ fontStyle: "italic", color: accent }}>hold.</span>
      </Text>
      <Text p={L[2]} x={M} font={SANS} color={muted}>A portable synth and sampler.</Text>
      <div style={{ position: "absolute", left: M, right: M, bottom: 168, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderTop: `2px solid ${rule}` }}>
        {POSTER_SPECS.map((s, i) => (
          <div key={s.label} style={{ paddingTop: 24, paddingLeft: i === 0 ? 0 : 24, borderLeft: i === 0 ? "none" : `2px solid ${rule}` }}>
            <div style={{ fontFamily: DISPLAY.family, fontWeight: 700, fontSize: 56, letterSpacing: "-0.03em", lineHeight: 1 }}>{s.n}</div>
            <div style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 28, marginTop: 12, color: muted }}>{s.label}</div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: M, right: M, bottom: M - 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ height: 76, padding: "0 36px", borderRadius: 38, background: accent, color: dark ? H.graphite : "#fff", fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, display: "flex", alignItems: "center" }}>Preorder now</span>
        <span style={{ fontFamily: DISPLAY.family, fontWeight: 700, fontSize: 64, letterSpacing: "-0.03em" }}>$449</span>
      </div>
      <Grain opacity={dark ? 0.08 : 0.12} />
    </AbsoluteFill>
  );
};
