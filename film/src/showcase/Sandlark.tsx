import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, interpolateColors, staticFile } from "@perplex/frames";
import { FONT, prng } from "./shared";
import { blurIn, EASE, inkUp, ramp, useTime, waterfall } from "../studio/motion";

/**
 * SANDLARK KITE FESTIVAL: fictional beach festival.
 * Use case: the event promo Reel (9:16) and the printed ticket (1:1).
 * Idea: the ticket is the kite. A square sheet folded twice along the lines printed on it makes the
 * classic kite, so the film only ever shows one piece of paper doing what the real one does.
 * Grid: 120 BPM, one beat = 15 frames. 34 beats = 510 frames = 17s.
 *
 * Shot plan (beats)
 *   0      A kite flying. "This kite is a ticket."
 *   5-8    It swoops to the camera; right flap opens on 7, left flap on 8.
 *   9-10   Turns upright and lands as a ticket on 10 (hit). "Show it at the gate."
 *   15-18  "Then fold it and fly it." Turns back, flaps close on 16.5 and 17.5.
 *   19-21  Dips, then shoots up; the camera pulls out with it. Every kite on the beach goes up. 21 (hit)
 *   26     Sandlark Kite Festival, date, price, "Get tickets".
 */
const C = { red: "#E5391D", deep: "#B92A12", yellow: "#FFC422", cream: "#FFF7E4", navy: "#10284F", sand: "#F3D79B", sand2: "#E6C27C", sea: "#0E6DB4", skyTop: "#0756A3", skyMid: "#1272BF", skyLow: "#8FD2F4" };
const b = (n: number) => Math.round(n * 15);
export const SANDLARK_FRAMES = b(34);
const A = 500; // half the sheet's diagonal

const FAMILY = '"Bricolage Grotesque", sans-serif';
const big = (size: number): React.CSSProperties => ({ fontFamily: FAMILY, fontWeight: 800, fontSize: size, lineHeight: 0.94, letterSpacing: "-0.035em", whiteSpace: "nowrap" });
const sans = (size: number, weight = 600): React.CSSProperties => ({ fontFamily: FONT.sans, fontWeight: weight, fontSize: size, lineHeight: 1.25, whiteSpace: "nowrap" });

const DisplayFont: React.FC = () => {
  const [handle] = useState(() => delayRender("Loading Bricolage Grotesque"));
  useEffect(() => {
    document.fonts.load('800 16px "Bricolage Grotesque"').finally(() => continueRender(handle));
  }, [handle]);
  return <style>{`@font-face { font-family: 'Bricolage Grotesque'; font-weight: 800; font-display: block; src: url('${staticFile("showcase/sandlark/bricolage-800.woff2")}') format('woff2'); }`}</style>;
};

// ─────────────────────────────────────────────── the ticket

/** Code 39, so the printed bars really scan. */
const C39: Record<string, string> = { "0": "nnnwwnwnn", "1": "wnnwnnnnw", "4": "nnnwwnnnw", "7": "nnnwnnwnw", S: "nnwnnnwwn", L: "nnwnnnnww", "*": "nwnnwnwnn" };
const Barcode: React.FC<{ code: string; unit: number; h: number }> = ({ code, unit, h }) => {
  let x = 0;
  const bars: React.ReactNode[] = [];
  Array.from(`*${code}*`).forEach((c, k) => {
    Array.from(C39[c]).forEach((w, i) => {
      const width = (w === "w" ? 3 : 1) * unit;
      if (i % 2 === 0) bars.push(<rect key={`${k}-${i}`} x={x} y={0} width={width} height={h} fill={C.navy} />);
      x += width;
    });
    x += unit;
  });
  return <svg width={x} height={h} style={{ display: "block" }}>{bars}</svg>;
};

/** Where the two creases meet the edges: tan(22.5°) up from the fold corner. */
const CREASE = 2 - Math.SQRT2;

/** 1000 x 1000. `lines` brightens the fold lines. */
export const TicketArt: React.FC<{ lines?: number }> = ({ lines = 0 }) => (
  <div style={{ position: "absolute", width: 1000, height: 1000, background: C.red, color: C.cream, overflow: "hidden" }}>
    <svg width={1000} height={1000} style={{ position: "absolute", inset: 0 }}>
      <path d={`M1000 1000L0 ${CREASE * 1000}M1000 1000L${CREASE * 1000} 0`} stroke={lines > 0 ? C.yellow : C.deep} strokeWidth={4 + 4 * lines} strokeDasharray="18 14" />
    </svg>
    <div style={{ position: "absolute", left: 64, top: 60, ...big(196) }}>
      Sandlark
      <div style={{ ...big(126), marginTop: 8 }}>Kite Festival</div>
    </div>
    <div style={{ position: "absolute", left: 70, top: 440, ...sans(46) }}>
      Saturday 17 April 2027
      <br />
      10 am to 6 pm
      <br />
      Sandlark Beach, North Gate
    </div>
    <div style={{ position: "absolute", left: 70, bottom: 70, background: C.cream, padding: "26px 30px 18px", borderRadius: 10, color: C.navy }}>
      <Barcode code="SL0417" unit={2.8} h={104} />
      <div style={{ ...sans(26), marginTop: 10, letterSpacing: "0.04em" }}>SL0417</div>
    </div>
    <div style={{ position: "absolute", right: 70, bottom: 70, textAlign: "right" }}>
      <div style={big(84)}>Admit one</div>
      <div style={{ ...sans(34), marginTop: 14 }}>Fold on the lines. Fly.</div>
    </div>
  </div>
);

type Pt = [number, number];
type V3 = [number, number, number];
/** Orthographic affine pose: maps the flat sheet's (x, y) to 3D. Columns are the images of the x and y axes. */
type Frame = { ex: V3; ey: V3; o: V3 };

const rotate = (v: V3, u: V3, deg: number): V3 => {
  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t);
  const n = Math.sin(t);
  const d = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) * (1 - c);
  return [v[0] * c + (u[1] * v[2] - u[2] * v[1]) * n + u[0] * d, v[1] * c + (u[2] * v[0] - u[0] * v[2]) * n + u[1] * d, v[2] * c + (u[0] * v[1] - u[1] * v[0]) * n + u[2] * d];
};
const turn = (f: Frame, u: V3, deg: number, about: V3 = [0, 0, 0]): Frame => {
  const p = rotate([f.o[0] - about[0], f.o[1] - about[1], f.o[2] - about[2]], u, deg);
  return { ex: rotate(f.ex, u, deg), ey: rotate(f.ey, u, deg), o: [p[0] + about[0], p[1] + about[1], p[2] + about[2]] };
};
const FLAT: Frame = { ex: [1, 0, 0], ey: [0, 1, 0], o: [0, 0, 0] };

// The sheet in its own coordinates: a square standing on its corner, centred on 0,0.
const TOP: Pt = [0, -A];
const BOT: Pt = [0, A];
const side = (s: -1 | 1, p: Pt): Pt => [s * p[0], p[1]];
const CORNER: Pt = [A, 0];
const WING: Pt = [A * CREASE, -A * (1 - CREASE)]; // where the crease meets the edge

const LIGHT: V3 = [-0.38, -0.46, 0.8];
/** Light on a facet relative to the sheet lying flat to camera: negative is shadow. */
const lit = (f: Frame) => {
  const n: V3 = [f.ex[1] * f.ey[2] - f.ex[2] * f.ey[1], f.ex[2] * f.ey[0] - f.ex[0] * f.ey[2], f.ex[0] * f.ey[1] - f.ex[1] * f.ey[0]];
  const s = n[2] < 0 ? -1 : 1;
  return s * (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) - LIGHT[2];
};

/** Chrome clips a transformed layer without smoothing, so the outer edges get a thin drawn line in the paper's own colour. */
const Edge: React.FC<{ f: Frame; pts: Pt[]; s: number; color: string }> = ({ f, pts, s, color }) => {
  const l = lit(f);
  const front = f.ex[0] * f.ey[1] - f.ex[1] * f.ey[0] > 0;
  const base = front ? C.red : color;
  const d = pts.map(([x, y]) => [x * f.ex[0] + y * f.ey[0] + f.o[0], x * f.ex[1] + y * f.ey[1] + f.o[1]].map((v) => v.toFixed(2)).join(" ")).join("L");
  return (
    <svg width={2} height={2} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <path d={"M" + d} fill="none" stroke={interpolateColors(Math.min(0.5, Math.abs(l) * (l < 0 ? 0.62 : 0.5)), [0, 1], [base, l < 0 ? "#3A1200" : "#FFFFFF"])} strokeWidth={2 / s} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
};

export type Pose = { x: number; y: number; s: number; rz: number; rx?: number; ry?: number; left: number; right: number; bow?: number; lines?: number };

const Facet: React.FC<{ f: Frame; pts: Pt[]; lines: number; back: string; shadow?: number }> = ({ f, pts, lines, back, shadow = 0 }) => {
  const front = f.ex[0] * f.ey[1] - f.ex[1] * f.ey[0] > 0;
  const l = lit(f);
  return (
    <div
      style={{
        position: "absolute",
        left: -A,
        top: -A,
        width: 2 * A,
        height: 2 * A,
        transformOrigin: A + "px " + A + "px",
        transform: "matrix(" + [f.ex[0], f.ex[1], f.ey[0], f.ey[1], f.o[0], f.o[1]].map((v) => v.toFixed(5)).join(",") + ")",
        clipPath: "polygon(" + pts.map(([x, y]) => x + A + "px " + (y + A) + "px").join(",") + ")",
        background: back,
      }}
    >
      {front ? (
        <div style={{ position: "absolute", left: A - 500, top: A - 500, width: 1000, height: 1000, transform: "rotate(45deg) scale(" + (A * Math.SQRT2) / 1000 + ")" }}>
          <TicketArt lines={lines} />
        </div>
      ) : null}
      <div style={{ position: "absolute", inset: 0, background: l < 0 ? "#3A1200" : "#FFFFFF", opacity: Math.min(0.5, Math.abs(l) * (l < 0 ? 0.62 : 0.5)) }} />
      {shadow > 0 ? <div style={{ position: "absolute", inset: 0, background: "#3A0C00", opacity: shadow }} /> : null}
    </div>
  );
};

/** left / right: 1 = flap open (ticket), 0 = folded over (kite). bow: how far the wings bend back in the wind. */
export const PaperKite: React.FC<{ p: Pose }> = ({ p }) => {
  const { bow = 0, lines = 0 } = p;
  const world = (f: Frame) => turn(turn(turn(f, [0, 0, 1], p.rz), [0, 1, 0], p.ry ?? 0), [1, 0, 0], p.rx ?? 0);
  const half = (s: -1 | 1) => turn(FLAT, [0, 1, 0], s * bow);
  const flap = (s: -1 | 1, open: number) => {
    const u: V3 = [s * Math.sin(Math.PI / 8), -Math.cos(Math.PI / 8), 0];
    return turn(turn(FLAT, u, s * -178 * (1 - open), [BOT[0], BOT[1], 0]), [0, 1, 0], s * bow);
  };
  // a half-open flap throws a shadow on the sheet under it
  const cast = (open: number) => 0.2 * Math.sin(Math.PI * Math.min(1, 1 - open));
  const order: [-1 | 1, number][] = p.left > p.right ? [[1, p.right], [-1, p.left]] : [[-1, p.left], [1, p.right]];
  // fully open and flat: one sheet, so the print stays crisp
  if (p.left === 1 && p.right === 1 && bow === 0) {
    return (
      <div style={{ position: "absolute", left: p.x, top: p.y, transform: "scale(" + p.s + ")" }}>
        <Facet f={world(FLAT)} pts={[TOP, CORNER, BOT, side(-1, CORNER)]} lines={lines} back={C.red} />
        <Edge f={world(FLAT)} pts={[TOP, CORNER, BOT, side(-1, CORNER), TOP]} s={p.s} color={C.red} />
      </div>
    );
  }
  return (
    <div style={{ position: "absolute", left: p.x, top: p.y, transform: "scale(" + p.s + ")" }}>
      {/* half a pixel of overlap down the spine hides the seam */}
      <Facet f={world(half(-1))} pts={[[1, -A], side(-1, WING), [1, A]]} lines={lines} back={C.red} shadow={cast(p.left)} />
      <Facet f={world(half(1))} pts={[TOP, side(1, WING), BOT]} lines={lines} back={C.red} shadow={cast(p.right)} />
      <Edge f={world(half(-1))} pts={[side(-1, WING), TOP]} s={p.s} color={C.red} />
      <Edge f={world(half(1))} pts={[side(1, WING), TOP]} s={p.s} color={C.red} />
      {order.map(([s, open]) => (
        <React.Fragment key={s}>
          <Facet f={world(flap(s, open))} pts={[side(s, CORNER), side(s, WING), BOT]} lines={lines} back={C.yellow} />
          <Edge f={world(flap(s, open))} pts={open === 1 ? [side(s, WING), side(s, CORNER), BOT] : [side(s, WING), side(s, CORNER), BOT, side(s, WING)]} s={p.s} color={C.yellow} />
        </React.Fragment>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────── the beach

const SMALL = 0.15; // hero's scale once the camera has pulled out
const HOME = { x: 640, y: 940 };
const HORIZON = 1236;
const COLORS: [string, string][] = [[C.yellow, C.red], [C.cream, C.navy], [C.red, C.cream], ["#FF8FA8", C.yellow], [C.navy, C.yellow], [C.cream, "#FF8FA8"], [C.yellow, C.navy]];

type Flyer = { x: number; y: number; s: number; px: number; py: number; c: [string, string]; k: number };
const FLYERS: Flyer[] = (() => {
  const r = prng(11);
  const out: Flyer[] = [];
  for (let tries = 0; tries < 4000 && out.length < 25; tries++) {
    const y = 880 + r() * 270;
    const f = { x: 50 + r() * 980, y, s: 0.075 + r() * 0.055, px: 0, py: 0, c: COLORS[out.length % COLORS.length], k: r() * 100 };
    if (Math.hypot(f.x - HOME.x, f.y - HOME.y) < 150 || out.some((o) => Math.hypot(o.x - f.x, (o.y - f.y) * 0.9) < 104)) continue;
    out.push(f);
  }
  out.sort((p, q) => p.x - q.x).forEach((f, i) => {
    const slot = i + (f.x > HOME.x ? 1 : 0); // leaves room for the hero's flyer
    f.px = 62 + (slot * 976) / out.length;
    f.py = 1302 + [0, 58, 22, 78][slot % 4];
  });
  return out;
})();
const HERO_SLOT = FLYERS.filter((f) => f.x <= HOME.x).length;
const HERO_FLYER = { px: 62 + (HERO_SLOT * 976) / FLYERS.length, py: 1302 + [0, 58, 22, 78][HERO_SLOT % 4] };

/** Same kite as the ticket, seen small: two sheet facets on top, two flaps below. */
const SmallKite: React.FC<{ x: number; y: number; s: number; rz: number; c: [string, string] }> = ({ x, y, s, rz, c }) => {
  const w = A * CREASE;
  const h = -A * (1 - CREASE);
  return (
    <g transform={`translate(${x} ${y}) rotate(${rz}) scale(${s})`}>
      <path d={`M0 ${-A}L${-w} ${h}L0 ${h}Z`} fill={c[1]} />
      <path d={`M0 ${-A}L${w} ${h}L0 ${h}Z`} fill={c[1]} />
      <path d={`M${-w} ${h}L${w} ${h}L0 ${A}Z`} fill={c[0]} />
      <path d={`M0 ${-A}L${w} ${h}L0 ${A}Z`} fill="#1A0A20" opacity={0.14} />
    </g>
  );
};

const tailPath = (at: (lag: number) => Pt, len: number, t: number, k: number) => {
  const pts = Array.from({ length: 17 }, (_, i): Pt => {
    const u = i / 16;
    const [x, y] = at(u * 5);
    return [x + u * len * 0.34 + Math.sin(t * 0.21 - i * 0.55 + k) * len * 0.07 * u, y + u * len * 0.94];
  });
  const mid = (p: Pt, q: Pt) => `${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
  return `M${pts[0][0]} ${pts[0][1]}` + pts.slice(1, -1).map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[i + 2])}`).join("");
};

const Person: React.FC<{ x: number; y: number; c: string; flip?: boolean }> = ({ x, y, c, flip }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
    <ellipse cx={8} cy={1} rx={20} ry={4} fill="#A8803C" opacity={0.45} />
    <path d="M-5 0L-2 -22M6 0L2 -22" stroke={C.navy} strokeWidth={6} strokeLinecap="round" />
    <path d="M0 -22L0 -38" stroke={c} strokeWidth={14} strokeLinecap="round" />
    <path d="M0 -38L-14 -52" stroke={c} strokeWidth={5} strokeLinecap="round" />
    <circle cx={1} cy={-54} r={7.5} fill="#6B3F26" />
  </g>
);

// ─────────────────────────────────────────────── staging

const mix = (a: number, c: number, p: number) => a + (c - a) * p;
const logmix = (a: number, c: number, p: number) => Math.exp(mix(Math.log(a), Math.log(c), p));

function hero(t: number): Pose {
  const swoop = ramp(t, b(5), b(6.75) - b(5), EASE.travel);
  const upright = ramp(t, b(8.75), b(10) - b(8.75), EASE.travel);
  const back = ramp(t, b(15.25), b(16.25) - b(15.25), EASE.travel);
  const dip = ramp(t, b(18.5), b(19.25) - b(18.5), EASE.travel);
  const fly = ramp(t, b(19.25), b(21) - b(19.25), EASE.travel);
  const ticket = upright * (1 - back);
  const air = 1 - swoop + fly; // 1 while it is flying, 0 while it is being a ticket
  const s = logmix(logmix(mix(mix(0.78, 0.92, swoop), 1.27, ticket), 0.86, dip), SMALL, fly);
  return {
    x: mix(540, HOME.x, fly) + air * (Math.sin(t * 0.052) * 46 + Math.sin(t * 0.021 + 1) * 24) * (s / 0.8) + 170 * Math.sin(Math.PI * swoop),
    y: mix(mix(1080, 1040, swoop) + 62 * ticket, HOME.y, fly) + air * Math.sin(t * 0.083) * 26 * (s / 0.8) + 90 * dip * (1 - fly) - 210 * Math.sin(Math.PI * swoop) * (1 - swoop),
    s,
    rz: air * (10 + Math.sin(t * 0.052 + 0.7) * 9) + 24 * Math.sin(2 * Math.PI * swoop) - 45 * ticket,
    ry: air * Math.sin(t * 0.06) * 16 + (1 - air) * Math.sin(t * 0.05) * 2.5 * (1 - ticket),
    right: ramp(t, b(7) - 5, 13, EASE.travel) * (1 - ramp(t, b(16.5) - 8, 13, EASE.travel)),
    left: ramp(t, b(8) - 5, 13, EASE.travel) * (1 - ramp(t, b(17.5) - 8, 13, EASE.travel)),
    bow: 15 * Math.min(1, air),
    lines: ramp(t, b(14.5), 10) * (1 - ramp(t, b(18), 8)),
  };
}
const tip = (p: Pose, u: number): Pt => {
  const a = (p.rz * Math.PI) / 180;
  return [p.x - Math.sin(a) * A * p.s * u, p.y + Math.cos(a) * A * p.s * u];
};

const Beach: React.FC<{ t: number }> = ({ t }) => {
  const h = hero(t);
  const pull = ramp(t, b(19.25), b(21) - b(19.25), EASE.travel);
  if (pull <= 0) return null;
  // The camera is tied to the hero: everything else scales away from it.
  const z = logmix(0.86 / SMALL, 1, pull);
  const up = (k: number) => ramp(t, b(20) + (k % 22), 34, EASE.arrive);
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <g transform={`translate(${h.x} ${h.y}) scale(${z}) translate(${-HOME.x} ${-HOME.y})`}>
        <rect x={-600} y={HORIZON} width={2300} height={70} fill={C.sea} />
        <path d={`M-600 ${HORIZON + 46}C-200 ${HORIZON + 26} 200 ${HORIZON + 66} 540 ${HORIZON + 44}S1300 ${HORIZON + 30} 1700 ${HORIZON + 50}V2400H-600Z`} fill="#FFFFFF" />
        <path d={`M-600 ${HORIZON + 56}C-200 ${HORIZON + 36} 200 ${HORIZON + 76} 540 ${HORIZON + 54}S1300 ${HORIZON + 40} 1700 ${HORIZON + 60}V2400H-600Z`} fill={C.sand} />
        <path d="M-600 1520C-100 1480 420 1560 780 1516S1400 1500 1700 1530V2400H-600Z" fill={C.sand2} />
        {FLYERS.map((f, i) => {
          const at = (lag: number): Pt => {
            const q = up(f.k) * 1;
            const u = t - lag;
            return [mix(f.px - 10, f.x, q) + Math.sin(u * 0.05 + f.k) * 15, mix(f.py - 50, f.y, q) + Math.sin(u * 0.08 + f.k * 2) * 9];
          };
          const [x, y] = at(0);
          const rz = 12 + Math.sin(t * 0.05 + f.k + 0.7) * 10;
          const s = f.s * mix(0.5, 1, up(f.k));
          const foot: Pt = [x - Math.sin((rz * Math.PI) / 180) * A * s, y + Math.cos((rz * Math.PI) / 180) * A * s];
          return (
            <g key={i}>
              <path d={`M${x} ${y}Q${mix(x, f.px, 0.35)} ${mix(y, f.py, 0.75)} ${f.px - 14} ${f.py - 52}`} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.4} fill="none" />
              <path d={tailPath((lag) => { const p = at(lag); return [foot[0] + p[0] - x, foot[1] + p[1] - y]; }, 620 * s, t, f.k)} stroke={f.c[1]} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <SmallKite x={x} y={y} s={s} rz={rz} c={f.c} />
            </g>
          );
        })}
        <path d={`M${HOME.x} ${HOME.y}Q${HOME.x + 30} 1240 ${HERO_FLYER.px - 14} ${HERO_FLYER.py - 52}`} stroke="#FFFFFF" strokeWidth={1.8} vectorEffect="non-scaling-stroke" fill="none" />
        {[...FLYERS, { ...HERO_FLYER, c: [C.red, C.red] as [string, string] }].sort((p, q) => p.py - q.py).map((f, i) => (
          <Person key={i} x={f.px} y={f.py} c={f.c[0]} />
        ))}
      </g>
    </svg>
  );
};

const Line: React.FC<{ t: number; from: number; to: number; lines: string[]; size: number; entry?: "fall" | "focus" | "still" }> = ({ t, from, to, lines, size, entry = "fall" }) => {
  if (t < from || t >= to + 6) return null;
  const out = ramp(t, to, 6, EASE.exitSoft);
  const fall = waterfall(t, from, lines.map(() => "normal" as const), { gap: 4 });
  return (
    <div style={{ position: "absolute", left: 79, top: 250, ...big(size), color: C.cream, opacity: 1 - out, transform: `translateY(${-60 * out}px)` }}>
      {lines.map((l, i) => (
        <div key={l} style={entry === "still" ? undefined : entry === "focus" ? blurIn(t, from + i * 4, 8, 12) : { visibility: fall[i].visible ? "visible" : "hidden", transform: `translateY(${fall[i].y}px)` }}>{l}</div>
      ))}
    </div>
  );
};

const End: React.FC<{ t: number }> = ({ t }) => {
  if (t < b(26)) return null;
  const f = blurIn(t, b(26), 9, 14);
  const info = inkUp(t, b(27), 9);
  const cta = ramp(t, b(28), 12);
  return (
    <div style={{ color: C.cream }}>
      <div style={{ position: "absolute", left: 76, top: 256, ...f }}>
        <div style={big(218)}>Sandlark</div>
        <div style={{ ...big(140), marginTop: 8 }}>Kite Festival</div>
      </div>
      <div style={{ position: "absolute", left: 84, top: 632, ...sans(46), opacity: info }}>
        Saturday 17 April, 10 am to 6 pm
      </div>
      <div style={{ position: "absolute", left: 84, top: 694, ...sans(46), opacity: info }}>$12, kite included. Kids go free.</div>
      <div style={{ position: "absolute", left: 84, right: 84, top: 1420, height: 116, borderRadius: 58, background: C.red, display: "flex", alignItems: "center", justifyContent: "center", ...sans(44), opacity: cta, transform: `scale(${0.95 + 0.05 * cta})` }}>
        Get tickets · link in bio
      </div>
    </div>
  );
};

export const SandlarkReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();
  const h = hero(t);
  const tail = t < b(12) ? 1 - ramp(t, b(5.75), 7, EASE.linear) : ramp(t, b(18), 12);
  const cord = 1 - ramp(t, b(5), 10);
  const foot = tip(h, 1);
  const p0 = hero(t);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${C.skyTop}, ${C.skyMid} 42%, ${C.skyLow} 84%)`, overflow: "hidden" }}>
      <DisplayFont />
      <Beach t={t} />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {cord > 0 ? <path d={`M${h.x} ${h.y}Q${h.x + 60} 1560 ${820} 2000`} stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={cord} /> : null}
        {tail > 0 ? (
          <path d={tailPath((lag) => { const q = hero(t - lag); const e = tip(q, 1); return t < b(19) || t > b(22) ? [e[0], e[1]] : [mix(foot[0], e[0], 0.3), mix(foot[1], e[1], 0.3)]; }, 640 * h.s * (t < b(12) ? 1 : tail), t, 0)} stroke={C.red} strokeWidth={Math.max(4, 15 * h.s)} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={tail} />
        ) : null}
      </svg>
      <PaperKite p={p0} />
      <Line t={t} from={0} to={b(5)} lines={["This kite", "is a ticket."]} size={186} entry="still" />
      <Line t={t} from={b(10)} to={b(14.25)} lines={["Show it", "at the gate."]} size={146} />
      <Line t={t} from={b(14.75)} to={b(18.75)} lines={["Then fold it", "and fly it."]} size={146} />
      <Line t={t} from={b(21)} to={b(25.5)} lines={["Come fly", "yours."]} size={200} entry="focus" />
      <End t={t} />
      {muted ? null : <Audio src={staticFile("showcase/sandlark/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};

/** The printed ticket, front. */
export const SandlarkTicket: React.FC = () => (
  <AbsoluteFill>
    <DisplayFont />
    <div style={{ transform: "scale(1.08)", transformOrigin: "0 0" }}>
      <TicketArt />
    </div>
  </AbsoluteFill>
);
