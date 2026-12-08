import React from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "@perplex/frames";
import { hash01, EASE, ramp, useTime } from "../studio/motion";
import { Stage3D } from "../studio/Stage3D";
import { Sky, Speaker } from "./HaloRadio";
import { Field } from "./NinthRoom";
import { Croissant } from "./Oro";
import { FONT } from "./shared";

/**
 * The opening of the PERPLEX Studio site.
 * Idea: one circle never moves. First it is the Earth, drawn live as on the site (docs/globe.js, sped up),
 * then every second the whole world around it changes, and each world is a piece the studio made, in the
 * site's order: a lamp shop, a bike van, a house, a radio, a run club, a gallery.
 * At the end it is the circle in the studio's own mark.
 * Grid: 120 BPM, one beat = 15 frames, the Earth = 6 beats, one world = 3 beats.
 */
const B = 15;
const n = (beats: number) => Math.round(beats * B);
/** The worlds in the site's order (docs/index.html WORLDS). */
export const WORLDS = ["orrolo", "spokewell", "linden", "halo", "volt", "ninth"] as const;
export const EARTH_FRAMES = n(6);
export const WORLD_FRAMES = n(3);
export const CIRCLE_FRAMES = EARTH_FRAMES + WORLDS.length * WORLD_FRAMES + n(5.2);

type Spot = { x: number; y: number; r: number; w: number; h: number };
/** `p` (0..1) is set only in the site's looping clips: the world has arrived and keeps moving, and p = 1 looks exactly like p = 0. */
type World = React.FC<{ u: number; c: Spot; p?: number }>;
const TAU = Math.PI * 2;

/** Busy drawings fade out where the page's headline sits: left on wide screens, below on tall ones. */
const calm = (c: Spot): React.CSSProperties => {
  const m = c.w > c.h ? "linear-gradient(90deg, transparent 43%, #000 52%)" : "linear-gradient(180deg, #000 55%, transparent 63%)";
  return { WebkitMaskImage: m, maskImage: m };
};

/** The Earth, as the site opens: the drawn globe (showcase/earth/drawn.html, a copy of docs/globe.js), in PERPLEX lime.
 *  Sped up and easing out: the pen has traced the coast by frame 25, the ink is in by 65, then the engraving holds. */
const Earth: World = ({ u, c }) => {
  const d = 9.4 * (1 - (1 - Math.min(1, Math.max(0, u / 84))) ** 1.4);
  return <Stage3D src="showcase/earth/drawn.html" query={`spot=${(c.x / c.w).toFixed(4)},${(c.y / c.h).toFixed(4)},${(c.r / c.w).toFixed(4)}&ink=0`} at={() => d} />;
};

/** Orrolo, as on the site: the lamp's glass globe is the circle, with the orrolo.shop pill (showcase/orrolo-lift/set.html).
 *  In the film a hand lifts it and sets it down within its beat; the site's loop plays the lift at its own pace. */
const Orrolo: World = ({ u, p }) => (
  <Stage3D src="showcase/orrolo-lift/set.html" at={() => (p === undefined ? Math.min(134, 30 + 2 * u) : p * 135)} />
);

const Volt: World = ({ u, c, p }) => {
  const { x, y, r } = c;
  const turn = ramp(u, 0, 26, EASE.arrive);
  // in the loop the minute hand goes once round the dial
  const set = ((150 + 190 * turn) * Math.PI) / 180 - Math.PI * 0.56;
  const min = set + TAU * (p ?? 0);
  const blink = Math.floor((p ?? 0) * 9) % 9;
  const hour = set / 12 + Math.PI * 0.94; // stays put, so the loop has no jump
  const hand = (a: number, l: number, s: number) => <line x1={x} y1={y} x2={x + Math.sin(a) * l * r} y2={y - Math.cos(a) * l * r} stroke="#0A0A0A" strokeWidth={s * r} strokeLinecap="round" />;
  return (
    <svg width={c.w} height={c.h} style={{ position: "absolute", inset: 0, background: "#0A0A0A" }}>
      <g style={{ maskImage: calm(c).maskImage, WebkitMaskImage: calm(c).WebkitMaskImage }}>
      <rect width={c.w} height={c.h} fill="#0A0A0A" />
      {Array.from({ length: Math.ceil(c.w / 150) + 1 }, (_, i) => {
        const w = 108 + 70 * hash01(i, 5);
        const h = c.h * (0.14 + 0.2 * hash01(i, 8));
        return (
          <g key={i} transform={`translate(${i * 150 - 20} ${(c.h > c.w ? c.h * 0.62 : c.h) - h})`}>
            <rect width={w + 34} height={h} fill="#161616" />
            {Array.from({ length: Math.floor(w / 26) * Math.floor(h / 40) }, (_, k) => {
              const cols = Math.floor(w / 26);
              const on = hash01(i * 97 + k, 3) < 0.15 + 0.6 * turn && !(p !== undefined && hash01(i * 97 + k, 20 + blink) < 0.05);
              return <rect key={k} x={18 + (k % cols) * 28} y={22 + Math.floor(k / cols) * 40} width={13} height={20} fill={on ? "#D4FF3A" : "#202020"} />;
            })}
          </g>
        );
      })}
      </g>
      <circle cx={x} cy={y} r={r} fill="#D4FF3A" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const q = i % 3 === 0;
        return <line key={i} x1={x + Math.sin(a) * r * (q ? 0.78 : 0.84)} y1={y - Math.cos(a) * r * (q ? 0.78 : 0.84)} x2={x + Math.sin(a) * r * 0.92} y2={y - Math.cos(a) * r * 0.92} stroke="#0A0A0A" strokeWidth={(q ? 0.043 : 0.022) * r} strokeLinecap="round" />;
      })}
      {hand(hour, 0.48, 0.078)}
      {hand(min, 0.72, 0.05)}
      <circle cx={x} cy={y} r={r * 0.065} fill="#0A0A0A" />
    </svg>
  );
};

/** The house at sunset: the circle is the low sun behind its roof. */
const Linden: World = ({ u, c, p }) => {
  const w = c.r * 3.7;
  const h = (w * 1000) / 1600;
  const top = c.y + 0.12 * c.r - 0.2 * h; // the ridge sits just below the middle of the sun
  const lawn = top + 0.775 * h;
  const drift = 0.04 * c.r * (u / WORLD_FRAMES); // the sun sinks a touch
  return (
    <AbsoluteFill style={{ background: "linear-gradient(#24264a 0%, #7d4a6b 38%, #e58a5a 62%, #f6b36d 74%)" }}>
      <div style={{ position: "absolute", left: c.x - c.r * 2.2, top: c.y - c.r * 2.2 + drift, width: c.r * 4.4, height: c.r * 4.4, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,214,150,0.55) 22%, rgba(255,170,100,0.18) 40%, transparent 62%)" }} />
      <div style={{ position: "absolute", left: c.x - c.r, top: c.y - c.r + drift, width: 2 * c.r, height: 2 * c.r, borderRadius: "50%", background: "radial-gradient(circle at 50% 45%, #fff6dc 0%, #ffd79a 55%, #ffb36a 100%)" }} />
      {p === undefined
        ? null
        : // thin evening clouds drift across the sun, each fading in and out on its own beat
          [0, 0.27, 0.55, 0.8].map((ph, i) => {
            const s = (p + ph) % 1;
            const cw = c.r * (1.6 + 0.5 * hash01(i, 2));
            const cx = c.x - c.r * 2.2 + c.r * 4.4 * hash01(i, 4) + c.r * 0.9 * (s - 0.5);
            const cy = c.y - c.r * (0.75 - 1.15 * hash01(i, 6));
            return <div key={i} style={{ position: "absolute", left: cx - cw / 2, top: cy, width: cw, height: c.r * 0.07, borderRadius: "50%", background: "#b8687a", filter: `blur(${c.r * 0.03}px)`, opacity: 0.7 * Math.sin(Math.PI * s) ** 2 }} />;
          })}
      {p === undefined ? null : (
        <div style={{ position: "absolute", left: c.x - c.r * 2.2, top: c.y - c.r * 2.2 + drift, width: c.r * 4.4, height: c.r * 4.4, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,226,170,0.5) 24%, transparent 50%)", opacity: 0.25 + 0.25 * Math.sin(TAU * p) }} />
      )}
      <Img src={staticFile("showcase/circle/house-dusk.webp")} style={{ position: "absolute", left: c.x - w / 2, top, width: w, height: h, WebkitMaskImage: "linear-gradient(90deg, transparent 4%, #000 17%, #000 83%, transparent 96%)", maskImage: "linear-gradient(90deg, transparent 4%, #000 17%, #000 83%, transparent 96%)" }} />
      {/* one lawn from the house to the bottom edge: two stacked gradients left a visible step in tall frames */}
      <div style={{ position: "absolute", left: 0, right: 0, top: lawn - 0.01 * h, bottom: 0, background: `linear-gradient(rgba(86,83,47,0) 0px, #56532f ${(0.03 * h).toFixed(0)}px, #47452a ${(0.25 * h).toFixed(0)}px, #34331e 100%)` }} />
    </AbsoluteFill>
  );
};

const Ninth: World = ({ u, c, p }) => {
  // the drawing's own centre sits at 62%, 40% with a radius of 9% of its width
  const w = c.r / 0.09;
  const h = w * 0.9;
  return (
    <AbsoluteFill style={{ background: "#EEEBE4" }}>
    <svg width={c.w} height={c.h} style={{ position: "absolute", inset: 0, ...calm(c) }}>
      <g transform={`translate(${c.x - w * 0.62} ${c.y - h * 0.4})`}>
        <Field w={w} h={h} t={0.34 + u / 34} fg="#121212" hi="#E8402A" stroke={c.r * 0.034} circle={false} wave={p === undefined ? undefined : TAU * p} />
      </g>
    </svg>
    <div style={{ position: "absolute", left: c.x - c.r, top: c.y - c.r, width: 2 * c.r, height: 2 * c.r, borderRadius: "50%", background: "#E8402A" }} />
    </AbsoluteFill>
  );
};

const Spokewell: World = ({ u, c, p }) => {
  const w = (0.345 * c.w) / c.r;
  const x = -0.64 - ((c.x - c.w / 2) / c.w) * w;
  const y = 1.145 + ((c.y - c.h / 2) / c.w) * w;
  const panel = c.w > c.h ? "linear-gradient(90deg, #86DDB5 42%, rgba(134,221,181,0) 51%)" : "linear-gradient(180deg, rgba(134,221,181,0) 53%, #8FEABF 59%)";
  return <><Stage3D src="showcase/spokewell/set.html" query={`look=${x.toFixed(4)},${y.toFixed(4)},2.72,${w.toFixed(4)}${p === undefined ? "" : "&loop=135"}`} at={() => (p === undefined ? n(18.4) + u * 0.8 : 135 + p * 135)} /><AbsoluteFill style={{ background: panel }} /></>;
};

const Oro: World = ({ u, c }) => {
  const k = c.r / 300;
  return (
    <AbsoluteFill style={{ background: "#F3EBDC" }}>
      <svg width={c.w} height={c.h} style={{ position: "absolute", inset: 0, ...calm(c) }}>
        <g transform={`translate(${c.x} ${c.y}) scale(${k}) rotate(${-u * 0.9})`}>
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 40}) translate(0 -465)`}>
              <Croissant cx={0} cy={0} scale={0.42} reg={3} id={`oc${i}`} />
            </g>
          ))}
        </g>
      </svg>
      <div style={{ position: "absolute", left: c.x - c.r, top: c.y - c.r, width: 2 * c.r, height: 2 * c.r, borderRadius: "50%", background: "#FF6A2B", color: "#F3EBDC", display: "grid", placeItems: "center", transform: `rotate(${-12 - 50 * (1 - ramp(u, -3, 24, EASE.arrive))}deg)` }}>
        <div style={{ textAlign: "center", fontFamily: FONT.display, fontWeight: 700, fontSize: c.r * 0.62, letterSpacing: "-0.04em", lineHeight: 1 }}>
          $4.50
          <div style={{ fontFamily: FONT.mono, fontWeight: 500, fontSize: c.r * 0.16, letterSpacing: "0.14em", marginTop: c.r * 0.08 }}>EACH</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const HaloRadio: World = ({ u, c, p }) => {
  // the speaker's light ring has an outer radius of 188 at width 520, centred 260 across and 306 down
  const k = c.r / 188;
  return (
    <AbsoluteFill>
      <Sky />
      <div style={{ position: "absolute", left: c.x - 260 * k, top: c.y - 306 * k }}>
        <Speaker on={p === undefined ? 1 : 0.82 + 0.18 * Math.cos(TAU * p * 2)} knob={p === undefined ? u * 4 : 180 + 360 * p} mhz={101.7} width={520 * k} id="oc-speaker" />
      </div>
    </AbsoluteFill>
  );
};

/** The studio's mark, drawn outward from its circle. */
const Mark: World = ({ u, c }) => {
  // the logo is 869 wide; its centre circle (outer edge) is 170 in radius at 434, 183
  const near = c.r / 170;
  // the circle has held still for seven worlds; now the camera pulls back to show what it belongs to
  const fit = (c.w > c.h ? c.w * 0.172 : c.w * 0.4) / 434;
  const k = Math.exp(Math.log(near) + (Math.log(Math.min(near, fit)) - Math.log(near)) * ramp(u, 10, 26, EASE.travel));
  // the globe's lines start as the circle itself and swing open, like a globe turning into view
  const open = ramp(u, 8, 22, EASE.travel);
  const real = ramp(u, 29, 3, EASE.linear);
  const art: React.CSSProperties = { position: "absolute", left: c.x - 434 * k, top: c.y - 183 * k, width: 869 * k, height: 366 * k };
  const line = { fill: "none", stroke: "#F5F4EF", strokeWidth: 20 } as const;
  return (
    <AbsoluteFill style={{ background: "#0B0B0B" }}>
      <svg viewBox="0 0 869 366" style={{ ...art, overflow: "visible", opacity: 1 - real }}>
        <ellipse cx={434} cy={183} rx={160 + 252 * open} ry={160.5} {...line} />
        <clipPath id="globe"><ellipse cx={434} cy={183} rx={160 + 252 * open} ry={160} /></clipPath>
        <g clipPath="url(#globe)">
          <ellipse cx={434} cy={183} rx={160 + 148 * open} ry={160 + 22 * open} {...line} />
          <path d={`M${264 - 252 * open} 184.500H274M594 184.500H${605 + 252 * open}`} {...line} />
        </g>
        <circle cx={434} cy={183} r={160.5} {...line} />
      </svg>
      <Img src={staticFile("showcase/launch/logo.png")} style={{ ...art, clipPath: real < 1 ? `circle(${152 * k}px at ${434 * k}px ${183 * k}px)` : undefined }} />
      {real > 0 && real < 1 ? <Img src={staticFile("showcase/launch/logo.png")} style={{ ...art, opacity: real }} /> : null}
    </AbsoluteFill>
  );
};

/** Every world by the number its site picture was rendered with, less one (media/worlds/<wide|tall>-<k+1>, OneWorld k). */
const SCENES: World[] = [Orrolo, Volt, Linden, Ninth, Spokewell, HaloRadio];
/** The film's order, the site's: its PIC, less one, after the Earth. */
const ORDER: World[] = [Earth, ...[0, 4, 2, 5, 1, 3].map((k) => SCENES[k])];
const startOf = (i: number) => (i === 0 ? 0 : EARTH_FRAMES + (i - 1) * WORLD_FRAMES);

/** Frames for each new world to spread out from the circle, like a ripple. */
export const RIPPLE = 22;
const ripple = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);

export const OneCircle: React.FC = () => {
  const t = useTime();
  const { width: w, height: h } = useVideoConfig();
  const c: Spot = w > h ? { x: w * 0.665, y: h * 0.47, r: h * 0.29, w, h } : { x: w / 2, y: h * 0.35, r: w * 0.33, w, h };
  const i = t < EARTH_FRAMES ? 0 : Math.min(ORDER.length, 1 + Math.floor((t - EARTH_FRAMES) / WORLD_FRAMES));
  const u = t - startOf(i);
  const Scene = ORDER[i] ?? Mark;
  const Before = i > 0 ? ORDER[i - 1] : null;
  const beforeU = i > 0 ? t - startOf(i - 1) : 0;
  // the new world grows out of the middle of the circle and keeps going to the edges
  const far = Math.hypot(Math.max(c.x, w - c.x), Math.max(c.y, h - c.y)) + 4;
  const p = Before && u < RIPPLE ? ripple(u / RIPPLE) : 1;
  return (
    <AbsoluteFill style={{ background: "#0B0B0B", overflow: "hidden" }}>
      {p < 1 && Before ? <Before u={beforeU} c={c} /> : null}
      <AbsoluteFill style={p < 1 ? { clipPath: `circle(${(far * p).toFixed(1)}px at ${c.x}px ${c.y}px)` } : undefined}>
        <Scene u={u} c={c} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** One world on its own, moving in a seamless loop: the site plays these while a world is on screen. */
export const LOOP_FRAMES = 135;
export const OneWorld: React.FC<{ k: number }> = ({ k }) => {
  const t = useTime();
  const { width: w, height: h } = useVideoConfig();
  const c: Spot = w > h ? { x: w * 0.665, y: h * 0.47, r: h * 0.29, w, h } : { x: w / 2, y: h * 0.35, r: w * 0.33, w, h };
  const Scene = SCENES[k];
  return (
    <AbsoluteFill style={{ background: "#0B0B0B", overflow: "hidden" }}>
      <Scene u={WORLD_FRAMES} c={c} p={(t % LOOP_FRAMES) / LOOP_FRAMES} />
    </AbsoluteFill>
  );
};
