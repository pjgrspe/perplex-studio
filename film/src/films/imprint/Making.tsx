/*
 * IMPRINT: "The making of the mark". Reel, 9:16, 21.3 s, 90 BPM (20 frames a beat, 80 a bar).
 *
 * Story: a blank tee hangs on a fence at night. The figure from the print, a paper cut-out of the
 * real artwork, comes down the alley, picks the shirt, sprays PERPLEX on it letter by letter (the
 * real lettering), stamps the globe logo, then leaps into his own place and becomes the print.
 * Night turns to dawn on the same framing: the finished Imprint. MAKE YOUR MARK, DEFINE YOUR PATH.
 *
 * The print is never redrawn: the letters, figure and logo are ink layers cut from the real flat
 * photo and multiplied onto the generated night shirt, so they take its light and shadow.
 * Everything the figure does runs at 15 fps (2-frame holds); the camera stays smooth.
 *
 *   0- 80  bar 1    alley at night (Flow). He hops towards camera out of the dark, leaps out of frame.
 *  80-160  bar 2    the blank tee on the fence (Flow). He lands below, climbs, leaps for the chest.
 * 160-320  bar 3-4  close on the chest (night still). Lands on the first beat; one letter a beat.
 * 320-372  bar 5    stamps the logo on the downbeat; steps back; leaps into his place and becomes ink.
 * 372-440           camera pulls back: the whole print on the night shirt. Held.
 * 440-456           the same framing turns to dawn (time passing, the one dissolve in the film).
 * 456-520           dawn, wide. MAKE YOUR MARK, / DEFINE YOUR PATH.
 * 520-560           dawn, close on the finished print.
 * 560-640  bar 8    end card: the globe logo, PERPLEX THE WORLD.
 */
import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "@perplex/frames";
import { EASE, ramp } from "../../studio/motion";

// The story is written in "units" of a 90 BPM grid (20 a beat). SLOW stretches it onto the
// track's grid: 1.2 puts it on 75 BPM (24 frames a beat) for the half-time trap beds.
const SLOW = 1.2;
export const MAKING = { fps: 30, width: 1080, height: 1920, duration: Math.round(640 * SLOW) };
const W = 1080;
const H = 1920;
const m = (name: string) => staticFile(`films/imprint/make/${name}`);
const f = (name: string) => staticFile(`films/imprint/${name}`);
const INK = "#0d0d0d";
const PAPER = "#f6f6f3";

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
// stop-motion holds of 2 real frames, whatever the grid
const step = (t: number) => (Math.floor((t * SLOW) / 2) * 2) / SLOW;
function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ── the night still (N2) is the world, in its own pixels
const N2 = { w: 1536, h: 2752 };
// the ink layers (980 x 640, cut from the flat at (640, 620)) placed on the night shirt
const PR = { ox: 476, oy: 1081, S: 0.88, w: 980, h: 640 };
const at = (u: number, v: number) => ({ x: PR.ox + u * PR.S, y: PR.oy + v * PR.S });
const LETTER_U = [80, 150, 215, 280, 345, 410, 480, 580];
const LET_V = [80, 255];
const LOGO_C = at(323, 576);
// the figure: rest centre and size (k = 1 is the size he has in the print)
const REST = at(324, 399.5);
const FIG = { w: 544 * PR.S, h: 463 * PR.S };
const NOZ = { fx: 0.796, fy: 0.21 }; // spray can nozzle inside the sprite
const SMALL = 0.35;

const nozzleToCentre = (nx: number, ny: number, k: number) => ({ x: nx - (NOZ.fx - 0.5) * FIG.w * k, y: ny - (NOZ.fy - 0.5) * FIG.h * k });

// spray path inside letter i, p in 0..1
function letterPoint(i: number, p: number) {
  const u = lerp(LETTER_U[i] - 4, LETTER_U[i + 1] + 4, p);
  const v = lerp(LET_V[0], LET_V[1], 0.5 + 0.5 * Math.sin(p * Math.PI * 5 - Math.PI / 2));
  return at(u, v);
}
const LETTER_AT = (i: number) => 168 + i * 20;
const LETTER_LEN = 14;

const Fonts: React.FC = () => {
  const [h] = useState(() => delayRender("archivo"));
  useEffect(() => {
    document.fonts.load('800 80px "Archivo"').then(() => document.fonts.load('600 30px "Archivo"')).then(() => continueRender(h));
  }, [h]);
  return <style>{`@font-face { font-family: "Archivo"; src: url(${f("archivo.woff2")}) format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; }`}</style>;
};

const type = (size: number, weight = 800, stretch = 100): React.CSSProperties => ({
  fontFamily: "Archivo",
  fontWeight: weight,
  fontStretch: `${stretch}%`,
  fontSize: size,
  lineHeight: 1,
  letterSpacing: "-0.01em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
});

const Line: React.FC<{ t: number; at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, at: a, children, style }) => {
  const p = ramp(t, a, 9, EASE.arrive);
  return (
    <div style={{ overflow: "hidden", paddingBottom: "0.1em" }}>
      <div style={{ transform: `translateY(${(1 - p) * 105}%)`, ...style }}>{children}</div>
    </div>
  );
};

/** The figure as a paper cut-out. Position is its centre, in the units of whatever layer holds it. */
const Figure: React.FC<{ x: number; y: number; w: number; rot?: number; squash?: number; light?: string; opacity?: number; shadow?: number }> = ({
  x,
  y,
  w,
  rot = 0,
  squash = 1,
  light = "brightness(0.8) sepia(0.3)",
  opacity = 1,
  shadow = 0,
}) => {
  const h = (w * FIG.h) / FIG.w;
  const box: React.CSSProperties = { position: "absolute", left: x - w / 2, top: y - h / 2 + h * (1 - squash), width: w, height: h * squash, transform: `rotate(${rot}deg)` };
  return (
    <>
      {shadow > 0 ? (
        <Img src={m("figure-sprite.png")} style={{ ...box, left: (box.left as number) + shadow * 0.6, top: (box.top as number) + shadow, filter: `brightness(0) blur(${3 + shadow * 0.15}px)`, opacity: 0.35 * opacity }} />
      ) : null}
      <Img src={m("figure-sprite.png")} style={{ ...box, filter: light, opacity }} />
    </>
  );
};

// ─────────────────────────────────────────────── bar 1: the alley

const Alley: React.FC<{ t: number }> = ({ t }) => {
  const ts = step(t);
  // four hops towards camera down the lit strip of the alley, then a leap out of frame
  const hops = [
    { x: 540, y: 1040, w: 34 },
    { x: 520, y: 1110, w: 60 },
    { x: 560, y: 1220, w: 100 },
    { x: 500, y: 1380, w: 165 },
    { x: 560, y: 1600, w: 270 },
  ];
  let x = hops[0].x;
  let y = hops[0].y;
  let w = hops[0].w;
  let lift = 0;
  let rot = 0;
  let squash = 1;
  if (ts < 64) {
    const k = Math.min(3, Math.floor(ts / 16));
    const p = Math.min(1, (ts - k * 16) / 10);
    const a = hops[k];
    const b = hops[k + 1];
    x = lerp(a.x, b.x, p);
    y = lerp(a.y, b.y, p);
    w = lerp(a.w, b.w, p);
    lift = Math.sin(p * Math.PI) * w * 0.9;
    squash = p >= 1 && ts - k * 16 < 13 ? 0.88 : 1;
    rot = Math.sin(p * Math.PI) * -6;
  } else {
    const p = (ts - 64) / 14;
    x = lerp(hops[4].x, 1300, p);
    y = lerp(hops[4].y, 300, p);
    w = lerp(hops[4].w, 420, p);
    lift = 0;
    rot = -14 * p;
  }
  const h = (w * FIG.h) / FIG.w;
  return (
    <>
      <OffthreadVideo src={m("alley.mp4")} muted style={{ position: "absolute", inset: 0, width: W, height: H }} />
      {ts < 64 ? <div style={{ position: "absolute", left: x - w * 0.45, top: y + h * 0.42, width: w * 0.9, height: w * 0.16, borderRadius: "50%", background: "rgba(0,0,0,0.55)", filter: `blur(${w * 0.05}px)` }} /> : null}
      <Figure x={x} y={y - lift} w={w} rot={rot} squash={squash} light="brightness(0.55) sepia(0.45) saturate(1.3)" />
    </>
  );
};

// ─────────────────────────────────────────────── bar 2: the blank tee, wide (Flow, locked camera)

const WIDE = { s: W / N2.w, ty: (H - N2.h * (W / N2.w)) / 2 };
const wide = (p: { x: number; y: number }) => ({ x: p.x * WIDE.s, y: p.y * WIDE.s + WIDE.ty });

const Fence: React.FC<{ t: number }> = ({ t }) => {
  const ts = step(t);
  // path in night-still pixels
  const keys = [
    { t: 0, x: -150, y: 2900, k: 0.35 },
    { t: 12, x: 520, y: 2470, k: 0.35 },
    { t: 24, x: 600, y: 2260, k: 0.35 },
    { t: 36, x: 640, y: 2080, k: 0.35 },
    { t: 60, x: 640, y: 2080, k: 0.35 },
    { t: 78, x: 700, y: 1250, k: 0.42 },
  ];
  let i = 0;
  while (i < keys.length - 2 && ts >= keys[i + 1].t) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const p = Math.max(0, Math.min(1, (ts - a.t) / Math.max(1, b.t - a.t - 2)));
  const pos = { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) - Math.sin(p * Math.PI) * (i === 0 ? 260 : 120) };
  const k = lerp(a.k, b.k, p);
  const landed = p >= 1 && ts - a.t < b.t - a.t;
  const fp = wide(pos);
  return (
    <>
      <OffthreadVideo src={m("blank.mp4")} muted style={{ position: "absolute", inset: 0, width: W, height: H }} />
      <Figure x={fp.x} y={fp.y} w={FIG.w * k * WIDE.s} rot={Math.sin(p * Math.PI) * -10} squash={landed && i < 3 ? 0.9 : 1} shadow={6} />
    </>
  );
};

// ─────────────────────────────────────────────── bars 3-6: the chest, the print being made

const PrintLetters: React.FC<{ ts: number }> = ({ ts }) => {
  const dabs: { x: number; y: number }[] = [];
  const N = 42;
  for (let i = 0; i < 7; i++) {
    const p = ramp(ts, LETTER_AT(i), LETTER_LEN, EASE.linear);
    const n = Math.floor(p * N);
    for (let j = 0; j <= n && p > 0; j++) {
      const q = letterPoint(i, j / N);
      dabs.push({ x: (q.x - PR.ox) / PR.S, y: (q.y - PR.oy) / PR.S });
    }
  }
  return (
    <svg
      style={{ position: "absolute", left: PR.ox, top: PR.oy, width: PR.w * PR.S, height: PR.h * PR.S, mixBlendMode: "multiply", overflow: "visible" }}
      viewBox={`0 0 ${PR.w} ${PR.h}`}
    >
      <defs>
        <radialGradient id="dab">
          <stop offset="0%" stopColor="#fff" stopOpacity="1" />
          <stop offset="55%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="sprayed" maskUnits="userSpaceOnUse" x={0} y={0} width={PR.w} height={PR.h}>
          {dabs.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={44} fill="url(#dab)" />
          ))}
        </mask>
      </defs>
      <image href={m("ink-letters.png")} x={0} y={0} width={PR.w} height={PR.h} mask="url(#sprayed)" style={{ filter: "brightness(1.12) saturate(1.25)" }} />
    </svg>
  );
};

const InkLayer: React.FC<{ file: string; opacity?: number; scale?: number; cx?: number; cy?: number }> = ({ file, opacity = 1, scale = 1, cx = 0, cy = 0 }) => (
  <Img
    src={m(file)}
    style={{
      position: "absolute",
      left: PR.ox,
      top: PR.oy,
      width: PR.w * PR.S,
      height: PR.h * PR.S,
      mixBlendMode: "multiply",
      opacity,
      transformOrigin: `${cx - PR.ox}px ${cy - PR.oy}px`,
      transform: `scale(${scale})`,
    }}
  />
);

const Chest: React.FC<{ t: number }> = ({ t }) => {
  // t counts from 160
  const T = t + 160;
  const ts = step(T);

  // ── camera: close on the letters with a slow push, then the pull back to the whole shirt
  const close = { s: 1.5 + 0.08 * ramp(T, 160, 212, EASE.linear), fx: 766, fy: 1300, px: 540, py: 860 };
  const back = ramp(T, 374, 22, EASE.travel);
  const hold = 1 + 0.02 * ramp(T, 396, 44, EASE.linear);
  const s = lerp(close.s, WIDE.s, back) * hold;
  const fx = lerp(close.fx, N2.w / 2, back);
  const fy = lerp(close.fy, N2.h / 2, back);
  const py = lerp(close.py, H / 2, back);
  const kn = (at: number) => { const d = (T - at) * SLOW; return d >= 0 && d < 1 ? 6 : d >= 1 && d < 2 ? -2 : 0; };
  const knock = kn(320) + kn(372);
  const tx = Math.min(0, Math.max(W - N2.w * s, W / 2 - fx * s));
  const ty = Math.min(0, Math.max(H - N2.h * s, py - fy * s)) + knock;

  // ── the figure
  let c = { x: 0, y: 0 };
  let k = SMALL;
  let rot = 0;
  let squash = 1;
  let figOpacity = 1;
  let shadow = 10;
  if (ts < 168) {
    // falls in from above onto the start of the P
    const p = ramp(ts, 160, 6, EASE.linear);
    const n = letterPoint(0, 0);
    const end = nozzleToCentre(n.x, n.y, SMALL);
    c = { x: lerp(end.x - 120, end.x, p), y: lerp(end.y - 420, end.y, p) };
    rot = lerp(-18, 0, p);
    squash = ts >= 166 ? 0.86 : 1;
  } else if (ts < 304) {
    // spraying: nozzle on the path while a letter is going on, a hop between letters
    const i = Math.min(6, Math.floor((ts - 168) / 20));
    const local = ts - LETTER_AT(i);
    if (local < LETTER_LEN) {
      const n = letterPoint(i, local / LETTER_LEN);
      c = nozzleToCentre(n.x, n.y, SMALL);
      rot = Math.sin((local / LETTER_LEN) * Math.PI * 5) * 3;
    } else {
      const p = (local - LETTER_LEN) / (20 - LETTER_LEN);
      const a = letterPoint(i, 1);
      const b = i < 6 ? letterPoint(i + 1, 0) : at(470, 300);
      const ca = nozzleToCentre(a.x, a.y, SMALL);
      const cb = nozzleToCentre(b.x, b.y, SMALL);
      c = { x: lerp(ca.x, cb.x, p), y: lerp(ca.y, cb.y, p) - Math.sin(p * Math.PI) * 70 };
      rot = -8 * Math.sin(p * Math.PI);
    }
  } else if (ts < 320) {
    // drops down to the logo
    const a = nozzleToCentre(at(470, 300).x, at(470, 300).y, SMALL);
    const b = { x: LOGO_C.x, y: LOGO_C.y - FIG.h * SMALL * 0.3 };
    const p = (ts - 304) / 14;
    c = { x: lerp(a.x, b.x, Math.min(1, p)), y: lerp(a.y, b.y, Math.min(1, p)) - Math.sin(Math.min(1, p) * Math.PI) * 160 };
    rot = 12 * Math.sin(Math.min(1, p) * Math.PI);
  } else if (ts < 360) {
    // stamps the logo, hops aside, looks at the work
    const b = { x: LOGO_C.x, y: LOGO_C.y - FIG.h * SMALL * 0.3 };
    const side = { x: LOGO_C.x - 230, y: LOGO_C.y - 20 };
    const p = ramp(ts, 328, 10, EASE.linear);
    c = { x: lerp(b.x, side.x, p), y: lerp(b.y, side.y, p) - Math.sin(p * Math.PI) * 90 };
    squash = ts < 324 ? 0.8 : ts >= 338 && ts < 342 ? 0.9 : 1;
  } else {
    // leaps into his place in the print and becomes ink
    const side = { x: LOGO_C.x - 230, y: LOGO_C.y - 20 };
    const p = ramp(ts, 360, 12, EASE.linear);
    c = { x: lerp(side.x, REST.x, p), y: lerp(side.y, REST.y, p) - Math.sin(p * Math.PI) * 260 };
    k = lerp(SMALL, 1, p);
    rot = lerp(0, 0, p) + Math.sin(p * Math.PI) * -16;
    shadow = lerp(10, 0, p);
    figOpacity = 1 - ramp(T, 372, 4, EASE.linear);
  }

  const logoP = ramp(T, 320, 4, EASE.arrive);
  const inkFig = ramp(T, 371, 4, EASE.linear);
  // mist at the nozzle while a letter is being sprayed
  const spraying = ts >= 168 && ts < 304 && ts - LETTER_AT(Math.min(6, Math.floor((ts - 168) / 20))) < LETTER_LEN;
  const noz = spraying ? letterPoint(Math.min(6, Math.floor((ts - 168) / 20)), (ts - LETTER_AT(Math.min(6, Math.floor((ts - 168) / 20)))) / LETTER_LEN) : null;

  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: N2.w, height: N2.h, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
      <Img src={m("night.jpg")} style={{ position: "absolute", inset: 0, width: N2.w, height: N2.h }} />
      <PrintLetters ts={ts} />
      {T >= 320 ? <InkLayer file="ink-logo.png" scale={lerp(1.18, 1, logoP)} cx={LOGO_C.x} cy={LOGO_C.y} /> : null}
      {inkFig > 0 ? <InkLayer file="ink-figure.png" opacity={inkFig} /> : null}
      {noz
        ? Array.from({ length: 22 }, (_, i) => {
            const a = rand(ts * 31 + i) * Math.PI * 2;
            const r = 8 + rand(ts * 17 + i * 3) * 46;
            return <div key={i} style={{ position: "absolute", left: noz.x + Math.cos(a) * r, top: noz.y + Math.sin(a) * r, width: 3 + rand(i * 7 + ts) * 4, height: 3 + rand(i * 7 + ts) * 4, borderRadius: "50%", background: "rgba(24,76,130,0.6)", mixBlendMode: "multiply" }} />;
          })
        : null}
      {figOpacity > 0 ? <Figure x={c.x} y={c.y} w={FIG.w * k} rot={rot} squash={squash} opacity={figOpacity} shadow={shadow} /> : null}
    </div>
  );
};

// ─────────────────────────────────────────────── dawn

const Dawn: React.FC<{ t: number }> = ({ t }) => (
  <>
    <OffthreadVideo src={m("dawn.mp4")} muted style={{ position: "absolute", inset: 0, width: W, height: H }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 1240, bottom: 0, background: "linear-gradient(180deg, rgba(8,10,14,0), rgba(8,10,14,0.55) 60%)" }} />
    <div style={{ position: "absolute", left: 80, top: 1370, color: PAPER }}>
      <Line t={t} at={20} style={type(72, 800, 100)}>
        Make your mark,
      </Line>
      <Line t={t} at={40} style={type(72, 800, 100)}>
        Define your path.
      </Line>
    </div>
  </>
);

const DawnClose: React.FC = () => (
  <OffthreadVideo src={m("dawn-close.mp4")} muted startFrom={36} style={{ position: "absolute", inset: 0, width: W, height: H }} />
);

const LOGO = { w: 868, h: 366 };
const End: React.FC<{ t: number }> = ({ t }) => {
  const p = ramp(t, 0, 16, EASE.arrive);
  const w = 560 * (0.92 + 0.08 * p) * (1 + 0.02 * ramp(t, 16, 64, EASE.linear));
  const h = (w * LOGO.h) / LOGO.w;
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <div
        style={{
          position: "absolute",
          left: 540 - w / 2,
          top: 820 - h / 2,
          width: w,
          height: h,
          background: INK,
          WebkitMaskImage: `url(${f("logo.png")})`,
          maskImage: `url(${f("logo.png")})`,
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
        }}
      />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1040, textAlign: "center", color: INK }}>
        <Line t={t} at={14} style={type(76, 800, 108)}>
          Perplex the world
        </Line>
      </div>
    </AbsoluteFill>
  );
};

export const Making: React.FC = () => {
  const t = useCurrentFrame() / SLOW; // story time, in units
  const dissolve = ramp(t, 440, 16, EASE.linear);
  const seq = (from: number, len: number) => ({ from: Math.round(from * SLOW), durationInFrames: Math.round(len * SLOW) });
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Fonts />
      <Sequence {...seq(0, 80)}>
        <Alley t={t} />
      </Sequence>
      <Sequence {...seq(80, 80)}>
        <Fence t={t - 80} />
      </Sequence>
      <Sequence {...seq(440, 80)}>
        <Dawn t={t - 440} />
      </Sequence>
      <Sequence {...seq(160, 296)}>
        <AbsoluteFill style={{ opacity: 1 - dissolve }}>
          <Chest t={t - 160} />
        </AbsoluteFill>
      </Sequence>
      <Sequence {...seq(520, 40)}>
        <DawnClose />
      </Sequence>
      <Sequence {...seq(560, 80)}>
        <End t={t - 560} />
      </Sequence>
      <Audio src={m("bed.wav")} />
    </AbsoluteFill>
  );
};
