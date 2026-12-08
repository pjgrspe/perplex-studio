import React from "react";
import { AbsoluteFill, Audio, staticFile } from "@perplex/frames";
import { FONT, Grain, prng } from "./shared";
import {
  blurIn,
  Cam,
  camera,
  cutTheCurve,
  EASE,
  type FontSpec,
  GAP,
  inkUp,
  layoutStack,
  ramp,
    type StackPlaced,
  TimeAt,
  useTime,
  waterfall,
} from "../studio/motion";

/**
 * BRASK COFFEE: fictional specialty coffee bar (energy dial: tactile).
 * Use case: the shop's Instagram Reel announcing the winter menu (9:16), plus a 4:5 menu poster.
 * What's new, what it costs, until when, opening hours and how to order are all on screen.
 * Grid: 100 BPM, one beat = 18 frames. 30 beats = 540 frames = 18s.
 *
 * One continuous top-down world: three drinks along a dark counter, 1080px apart.
 * Shot plan (beats)
 *   0      Espresso, crema blooming. "The winter menu is here." already on screen (frame 0 reads).
 *   3      Milk lands: a tulip pours itself in three pushes; the pull-through at 4.5 finishes it.
 *          Copy swaps to drink 1 (waterfall): Brown Butter Latte, $6.
 *   6      seam  camera travels right along the counter; the copy rides out on the same vector
 *          (cut the curve) and drink 2's copy rides in.
 *   8      HIT   an orange peel drops into the cortado (shrinks as it falls away from us), rings.
 *   12     seam  travel right again to the cold brew; copy inks up.
 *   13-14  three ice cubes drop on the half beats (clinks).
 *   15     cream spirals in and blooms.
 *   18     seam  pull back: all three on the counter with names and prices; "Here till February."
 *   22     the row lifts into the end card: wordmark, hours and address, "Order ahead" CTA.
 * Accents on b3, b8 and b22 only.
 */
const K = {
  ground: "#1B120C",
  milk: "#F6EFE4",
  crema: "#D8B288",
  cremaDim: "rgba(216,178,136,0.72)",
  coffee: "#3A2214",
  foam: "#F3E6D2",
  peel: "#E9822F",
};
export const BRASK_BPM = 100;
const BEAT = 18;
const b = (n: number) => Math.round(n * BEAT);
export const BRASK_FRAMES = b(30);
const W = 1080;
const H = 1920;

export const MILK = b(3);
const PAN1 = b(6);
const PEEL = b(8);
const PAN2 = b(12);
const ICE = [b(13), b(13.5), b(14)];
const CREAM = b(15);
const PULL = b(18);
const LIFT = b(22);

const CUP_Y = 720;
const CUPS = [540, 1620, 2700];
const PULL_S = 0.32;
const PULL_Y = 183;
const END_S = 0.33;
const END_Y = 361;

const SERIF: FontSpec = { family: FONT.serif, weight: 400 };
const SERIF_I: FontSpec = { family: FONT.serif, weight: 400, style: "italic" };
const SANS: FontSpec = { family: FONT.sans, weight: 500 };
const MONO: FontSpec = { family: FONT.mono, weight: 500, letterSpacingEm: 0.2 };
const DISPLAY: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: -0.02 };
const WORDMARK: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: 0.18 };

const DRINKS = [
  { name: "Brown Butter Latte", short: ["Brown Butter", "Latte"], notes: "Browned butter, oat milk, sea salt", price: 6 },
  { name: "Orange Cortado", short: ["Orange", "Cortado"], notes: "Double ristretto, orange zest, raw sugar", price: 5 },
  { name: "Cardamom Cold Brew", short: ["Cardamom", "Cold Brew"], notes: "18-hour brew, cardamom cream", price: 5.5 },
];
const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

// ─────────────────────────────────────────────── shared bits

const Line: React.FC<{ p: StackPlaced; font: FontSpec; color: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ p, font, color, children, style }) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      top: p.top,
      textAlign: "center",
      fontFamily: font.family,
      fontWeight: font.weight,
      fontStyle: font.style,
      fontSize: p.size,
      lineHeight: p.lineHeight,
      letterSpacing: `${font.letterSpacingEm ?? 0}em`,
      color,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </div>
);

const Falls: React.FC<{ t: number; at: number; words: string[] }> = ({ t, at, words }) => {
  const w = waterfall(t, at, words.map((_, i) => (i === words.length - 1 ? "anchor" : "normal")));
  return (
    <>
      {words.map((x, i) => (
        <span key={i} style={{ display: "inline-block", whiteSpace: "pre", visibility: w[i].visible ? "visible" : "hidden", transform: `translateY(${w[i].y}px)` }}>
          {x}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
};

/** Concentric rings spreading from a drop point on a liquid surface. */
const Ripples: React.FC<{ t: number; at: number; x: number; y: number; max: number; color: string }> = ({ t, at, x, y, max, color }) => {
  if (t < at) return null;
  return (
    <g>
      {[0, 5, 10].map((d) => {
        const p = ramp(t, at + d, 26, EASE.arrive);
        if (t < at + d || p >= 1) return null;
        return <circle key={d} cx={x} cy={y} r={14 + (max - 14) * p} fill="none" stroke={color} strokeWidth={5 * (1 - p) + 1} opacity={0.55 * (1 - p)} />;
      })}
    </g>
  );
};

const Shadow: React.FC<{ x: number; y: number; r: number; o?: number }> = ({ x, y, r, o = 0.5 }) => (
  <circle cx={x + 20} cy={y + 30} r={r} fill="#000" opacity={o} filter="url(#brask-soft)" />
);

// ─────────────────────────────────────────────── drink 1: latte with a tulip

/**
 * Tulip, built like the real pour: each push lands as a disc, and the NEXT push hollows it into a
 * U (crema shows through the hole it opens), so the layers nest. The last push is the heart; the
 * pull-through drags a crema notch into its top and draws the milk stem down through every layer.
 */
const TULIP = [
  { dy: 64, R: 116, hole: 96, hdy: -30 },
  { dy: 2, R: 88, hole: 70, hdy: -28 },
  { dy: -64, R: 60, hole: 0, hdy: 0 },
];

export const LatteCup: React.FC<{ x: number; y: number; t: number; id: string }> = ({ x, y, t, id }) => {
  const bloom = 0.62 + 0.38 * ramp(t, 0, b(2.5), EASE.arrive);
  const starts = [MILK, MILK + 9, MILK + 18];
  const pull = ramp(t, MILK + 27, 10, EASE.travel);
  // where the milk stream is landing right now (top-down, a bright point that moves)
  const pouring = t >= MILK - 2 && t < MILK + 38;
  const blobIdx = Math.max(0, starts.filter((s) => t >= s).length - 1);
  const stream =
    t < MILK + 27
      ? { x, y: y + TULIP[blobIdx].dy + 6 * Math.sin(t * 1.3), r: 16 }
      : { x, y: y - 150 + 330 * pull, r: 16 * (1 - ramp(t, MILK + 33, 5, EASE.linear)) };
  return (
    <g>
      <Shadow x={x} y={y} r={330} />
      <circle cx={x} cy={y} r={330} fill="#EEE6D9" />
      <circle cx={x} cy={y} r={268} fill="none" stroke="#DCD1C0" strokeWidth={4} />
      <g transform={`rotate(-28 ${x} ${y})`}>
        <rect x={x + 214} y={y - 34} width={118} height={68} rx={34} fill="#000" opacity={0.25} filter="url(#brask-soft)" transform="translate(10 16)" />
        <rect x={x + 214} y={y - 34} width={118} height={68} rx={34} fill="#F8F4EC" />
        <rect x={x + 244} y={y - 14} width={62} height={28} rx={14} fill="#E6DDCE" />
      </g>
      <circle cx={x} cy={y} r={250} fill="#F8F4EC" />
      <circle cx={x} cy={y} r={224} fill="#E7DED0" />
      <defs>
        <radialGradient id={`${id}-crema`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#CC9761" />
          <stop offset={`${Math.round(bloom * 72)}%`} stopColor="#A9693B" />
          <stop offset="100%" stopColor="#6A3D20" />
        </radialGradient>
        <clipPath id={`${id}-liquid`}>
          <circle cx={x} cy={y} r={212} />
        </clipPath>
      </defs>
      <circle cx={x} cy={y} r={212} fill={K.coffee} />
      <circle cx={x} cy={y} r={212 * bloom} fill={`url(#${id}-crema)`} />
      <g clipPath={`url(#${id}-liquid)`}>
        {TULIP.map((L, i) => {
          if (t < starts[i]) return null;
          const grow = ramp(t, starts[i], 11, EASE.arrive);
          const next = i + 1 < starts.length ? ramp(t, starts[i + 1], 11, EASE.arrive) : 0;
          const cy = y + L.dy + 8 * next;
          return (
            <g key={i}>
              <circle cx={x} cy={cy} r={L.R * grow * (1 + 0.06 * next)} fill={K.foam} />
              {L.hole && next > 0 ? <circle cx={x} cy={cy + L.hdy} r={L.hole * next} fill="#B9804F" /> : null}
            </g>
          );
        })}
        {t >= MILK + 27 ? <path d={`M ${x - 30} ${y - 130} Q ${x - 6} ${y - 112} ${x} ${y - 78} Q ${x + 6} ${y - 112} ${x + 30} ${y - 130} Z`} fill="#B9804F" opacity={ramp(t, MILK + 27, 4, EASE.linear)} /> : null}
        {t >= MILK + 27 ? (
          <line x1={x} y1={y - 150} x2={x} y2={y - 150 + 330 * pull} stroke={K.foam} strokeWidth={7} strokeLinecap="round" />
        ) : null}
        {pouring && stream.r > 0.5 ? (
          <>
            <circle cx={stream.x} cy={stream.y} r={stream.r + 10} fill={K.foam} opacity={0.35} />
            <circle cx={stream.x} cy={stream.y} r={stream.r} fill="#FFFFFF" />
          </>
        ) : null}
      </g>
      <circle cx={x} cy={y} r={250} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.7} />
    </g>
  );
};

// ─────────────────────────────────────────────── drink 2: orange cortado

/** A dried orange wheel floating on the cortado: rind, pith, and translucent segments. */
const Peel: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g>
    <circle cx={x} cy={y} r={74} fill={K.peel} />
    <circle cx={x} cy={y} r={64} fill="#FCE9CF" />
    <circle cx={x} cy={y} r={58} fill="#F4A24A" />
    {Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      return <line key={i} x1={x} y1={y} x2={x + 58 * Math.cos(a)} y2={y + 58 * Math.sin(a)} stroke="#FCE9CF" strokeWidth={4} />;
    })}
    <circle cx={x} cy={y} r={9} fill="#FCE9CF" />
    <circle cx={x - 18} cy={y - 22} r={34} fill="#FFFFFF" opacity={0.12} />
  </g>
);

const CortadoGlass: React.FC<{ x: number; y: number; t: number; id: string }> = ({ x, y, t, id }) => {
  const fall = ramp(t, PEEL - 9, 9, EASE.exitSoft);
  const landed = t >= PEEL;
  const px = x + 18;
  const py = y - 6;
  const sc = landed ? 1 : 1.9 - 0.9 * fall;
  const rot = landed ? 0 : 50 * (1 - fall);
  const shadowOff = landed ? 6 : 6 + 70 * (1 - fall);
  return (
    <g>
      <Shadow x={x} y={y} r={300} o={0.45} />
      <circle cx={x} cy={y} r={300} fill="#5E4130" />
      {[280, 250, 214, 170].map((r, i) => (
        <circle key={r} cx={x + 6 * i} cy={y - 4 * i} r={r} fill="none" stroke="#4E3526" strokeWidth={3} opacity={0.8} />
      ))}
      <defs>
        <radialGradient id={`${id}-cort`} cx="48%" cy="46%" r="52%">
          <stop offset="0%" stopColor="#EED8B8" />
          <stop offset="45%" stopColor="#D3A06A" />
          <stop offset="100%" stopColor="#8A522D" />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={214} fill="rgba(255,255,255,0.08)" />
      <circle cx={x} cy={y} r={186} fill={`url(#${id}-cort)`} />
      <Ripples t={t} at={PEEL} x={px} y={py} max={180} color="#FFF3E2" />
      {t >= PEEL - 9 ? (
        <g>
          <g opacity={0.35} transform={`translate(${shadowOff} ${shadowOff * 1.4})`} filter="url(#brask-soft)">
            <circle cx={px} cy={py} r={78 * sc} fill="#000" />
          </g>
          <g transform={`translate(${px} ${py}) scale(${sc}) rotate(${rot}) translate(${-px} ${-py})`}>
            <Peel x={px} y={py} />
          </g>
        </g>
      ) : null}
      <circle cx={x} cy={y} r={214} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={6} />
      <circle cx={x} cy={y} r={198} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={14} />
      <path d={`M ${x - 150} ${y - 120} A 192 192 0 0 1 ${x - 20} ${y - 191}`} fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" opacity={0.55} />
    </g>
  );
};

// ─────────────────────────────────────────────── drink 3: cardamom cold brew

const CUBES = [
  { dx: -64, dy: -48, rot: 14 },
  { dx: 66, dy: -14, rot: -22 },
  { dx: -8, dy: 74, rot: 36 },
];

function spiral(x: number, y: number, turns: number, rMax: number) {
  const pts: string[] = [];
  const n = 120;
  for (let i = 0; i <= n; i++) {
    const p = i / n;
    const a = p * turns * Math.PI * 2;
    const r = 8 + rMax * p;
    pts.push(`${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M ${pts.join(" L ")}`;
}

const ColdBrewGlass: React.FC<{ x: number; y: number; t: number; id: string }> = ({ x, y, t, id }) => {
  const draw = ramp(t, CREAM, b(1), EASE.travel);
  const bloomP = ramp(t, CREAM + b(1), b(3), EASE.arrive);
  const LEN = 1500;
  return (
    <g>
      <g transform={`rotate(8 ${x} ${y})`}>
        <rect x={x - 300} y={y - 300} width={600} height={600} rx={18} fill="#000" opacity={0.4} filter="url(#brask-soft)" transform="translate(18 26)" />
        <rect x={x - 300} y={y - 300} width={600} height={600} rx={18} fill="#E6DED0" />
        <rect x={x - 270} y={y - 270} width={540} height={540} rx={10} fill="none" stroke="#D3C8B6" strokeWidth={3} strokeDasharray="10 9" />
      </g>
      <Shadow x={x} y={y} r={215} o={0.35} />
      <circle cx={x} cy={y} r={212} fill="rgba(255,255,255,0.18)" />
      <circle cx={x + 4} cy={y + 6} r={186} fill="#25160D" />
      <defs>
        <clipPath id={`${id}-cb`}>
          <circle cx={x + 4} cy={y + 6} r={186} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-cb)`}>
        {t >= CREAM ? (
          <g transform={`rotate(${40 * bloomP} ${x} ${y})`}>
            <path
              d={spiral(x, y, 2.6, 150)}
              fill="none"
              stroke="#EAD8BE"
              strokeWidth={13 + 5 * bloomP}
              strokeLinecap="round"
              strokeDasharray={LEN}
              strokeDashoffset={LEN * (1 - draw)}
              opacity={0.95 - 0.1 * bloomP}
            />
          </g>
        ) : null}
        {ICE.map((at, i) => (
          <Ripples key={i} t={t} at={at} x={x + CUBES[i].dx} y={y + CUBES[i].dy} max={130} color="#BFD3DA" />
        ))}
        {CUBES.map((c, i) => {
          const at = ICE[i];
          if (t < at - 6) return null;
          const p = ramp(t, at - 6, 6, EASE.exitSoft);
          const landed = t >= at;
          const s = landed ? 1 : 1.8 - 0.8 * p;
          const settle = landed ? 6 * Math.exp(-(t - at) / 4) * Math.sin((t - at) * 0.9) : 0;
          const cx = x + c.dx;
          const cy = y + c.dy;
          return (
            <g key={i} transform={`translate(${cx} ${cy}) scale(${s}) rotate(${c.rot + (landed ? settle : 30 * (1 - p))})`} opacity={landed ? 1 : p}>
              <rect x={-56} y={-56} width={112} height={112} rx={22} fill="rgba(214,232,238,0.26)" stroke="rgba(255,255,255,0.62)" strokeWidth={4} />
              <path d="M -34 -38 L 30 -38" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.7} />
              <rect x={-30} y={-26} width={60} height={60} rx={12} fill="rgba(255,255,255,0.1)" />
            </g>
          );
        })}
      </g>
      <circle cx={x} cy={y} r={212} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={6} />
      <path d={`M ${x - 160} ${y - 100} A 200 200 0 0 1 ${x - 40} ${y - 196}`} fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" opacity={0.5} />
    </g>
  );
};

// ─────────────────────────────────────────────── the counter

const BEANS = (() => {
  const r = prng(41);
  const out: { x: number; y: number; a: number }[] = [];
  while (out.length < 22) {
    const x = -200 + r() * 3500;
    const y = 260 + r() * 980;
    // keep beans off the drinks
    if (CUPS.some((c) => Math.hypot(x - c, y - CUP_Y) < 400)) continue;
    out.push({ x, y, a: r() * 180 });
  }
  return out;
})();

export const Counter: React.FC<{ beans?: boolean }> = ({ beans = true }) => (
  <g>
    {Array.from({ length: 34 }, (_, i) => {
      const y = -400 + i * 80 + (i % 3) * 13;
      return <path key={i} d={`M -1400 ${y} C 0 ${y + 18}, 1600 ${y - 22}, 4500 ${y + 10}`} fill="none" stroke="#FFFFFF" strokeWidth={i % 4 === 0 ? 3 : 1.5} opacity={0.035} />;
    })}
    {(beans ? BEANS : []).map((bn, i) => (
      <g key={i} transform={`rotate(${bn.a} ${bn.x} ${bn.y})`}>
        <ellipse cx={bn.x + 4} cy={bn.y + 6} rx={17} ry={12} fill="#000" opacity={0.35} />
        <ellipse cx={bn.x} cy={bn.y} rx={17} ry={12} fill="#4A2C1A" />
        <path d={`M ${bn.x - 13} ${bn.y} C ${bn.x - 4} ${bn.y - 5}, ${bn.x + 4} ${bn.y + 5}, ${bn.x + 13} ${bn.y}`} fill="none" stroke="#1E110A" strokeWidth={3} strokeLinecap="round" />
      </g>
    ))}
  </g>
);

const World: React.FC<{ t: number }> = ({ t }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
    <defs>
      <filter id="brask-soft" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="18" />
      </filter>
    </defs>
    <Counter />
    <LatteCup x={CUPS[0]} y={CUP_Y} t={t} id="r1" />
    <CortadoGlass x={CUPS[1]} y={CUP_Y} t={t} id="r2" />
    <ColdBrewGlass x={CUPS[2]} y={CUP_Y} t={t} id="r3" />
  </svg>
);

// ─────────────────────────────────────────────── copy

const TEXT_CY = 1470;

function drinkLayout(i: number) {
  const d = DRINKS[i];
  return layoutStack(
    [
      { text: `NEW · 0${i + 1} / 03`, font: MONO, maxSize: 28, lineHeight: 1.1 },
      { text: d.name, font: SERIF, maxSize: 124, lineHeight: 1, gap: GAP.label, scaleBy: "max" },
      { text: d.notes, font: SANS, maxSize: 36, lineHeight: 1.15, gap: GAP.label },
      { text: "$5.50", font: DISPLAY, maxSize: 96, lineHeight: 1, gap: GAP.group },
    ],
    { cy: TEXT_CY, maxWidth: 940 },
  );
}

/** Price lands on its beat with a focus pull: never a counting number that shows a wrong price. */
const Price: React.FC<{ p: StackPlaced; value: number; t: number; at: number }> = ({ p, value, t, at }) => {
  if (t < at) return null;
  const f = blurIn(t, at, 6, 10);
  return (
    <Line p={p} font={DISPLAY} color={K.milk} style={{ filter: f.filter, opacity: f.opacity }}>
      {money(value)}
    </Line>
  );
};

const DrinkCopy: React.FC<{ t: number; i: number; entry: "fall" | "ride" | "ink"; at: number }> = ({ t, i, entry, at }) => {
  const L = drinkLayout(i);
  const d = DRINKS[i];
  const ink = entry === "ink" ? inkUp(t, at, 8) : 1;
  const nameColor = entry === "ink" ? `rgba(246,239,228,${0.15 + 0.85 * ink})` : K.milk;
  return (
    <>
      <Line p={L[0]} font={MONO} color={K.crema}>{`NEW · 0${i + 1} / 03`}</Line>
      <Line p={L[1]} font={SERIF} color={nameColor}>
        {entry === "fall" ? <Falls t={t} at={at} words={d.name.split(" ")} /> : d.name}
      </Line>
      <Line p={L[2]} font={SANS} color={K.cremaDim} style={{ opacity: entry === "fall" ? ramp(t, at + 8, 8) : entry === "ink" ? ink : 1 }}>
        {d.notes}
      </Line>
      <Price p={L[3]} value={d.price} t={t} at={entry === "fall" ? at + 10 : at + 4} />
    </>
  );
};

function openLayout() {
  return layoutStack(
    [
      { text: "BRASK COFFEE", font: MONO, maxSize: 28, lineHeight: 1.1 },
      { text: "The winter menu", font: SERIF, maxSize: 132, lineHeight: 1, gap: GAP.label, scaleBy: "max" },
      { text: "is here.", font: SERIF_I, maxSize: 132, lineHeight: 1, gap: GAP.line },
    ],
    { cy: TEXT_CY, maxWidth: 940 },
  );
}

const OpenCopy: React.FC<{ t: number }> = ({ t }) => {
  const L = openLayout();
  const out = ramp(t, MILK - 4, 6, EASE.exit);
  const style = { filter: `blur(${(8 * out).toFixed(2)}px)`, opacity: 1 - out };
  return (
    <div style={{ position: "absolute", inset: 0, ...style }}>
      <Line p={L[0]} font={MONO} color={K.crema}>BRASK COFFEE</Line>
      <Line p={L[1]} font={SERIF} color={K.milk}>The winter menu</Line>
      <Line p={L[2]} font={SERIF_I} color={K.crema}>is here.</Line>
    </div>
  );
};

/** Screen position of a world point under the camera (labels stay crisp in screen space). */
const toScreen = (cam: ReturnType<typeof camera>, x: number, y: number) => ({
  x: W / 2 + (x - W / 2) * cam.scale - cam.x,
  y: H / 2 + (y - H / 2) * cam.scale - cam.y,
});

const RowLabels: React.FC<{ t: number; cam: ReturnType<typeof camera> }> = ({ t, cam }) => (
  <>
    {DRINKS.map((d, i) => {
      const s = toScreen(cam, CUPS[i], CUP_Y);
      const top = s.y + 330 * cam.scale + 34;
      const a = ramp(t, PULL + 10 + i * 3, 10, EASE.arrive);
      return (
        <div key={i} style={{ position: "absolute", left: s.x - 170, width: 340, top, textAlign: "center", opacity: a, transform: `translateY(${14 * (1 - a)}px)` }}>
          <div style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 34, lineHeight: 1.2, color: K.milk }}>{d.short[0]}<br />{d.short[1]}</div>
          <div style={{ fontFamily: FONT.mono, fontWeight: 500, fontSize: 32, marginTop: 10, color: K.crema, letterSpacing: "0.06em" }}>{money(d.price)}</div>
        </div>
      );
    })}
  </>
);

function holdLayout() {
  return layoutStack(
    [
      { text: "Here till", font: SERIF, maxSize: 132, lineHeight: 1 },
      { text: "February.", font: SERIF_I, maxSize: 132, lineHeight: 1, gap: GAP.line },
    ],
    { cy: 1260, maxWidth: 940 },
  );
}

const HoldCopy: React.FC<{ t: number }> = ({ t }) => {
  const L = holdLayout();
  const out = ramp(t, LIFT - 6, 8, EASE.exit);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - out, transform: `translateY(${-40 * out}px)` }}>
      <Line p={L[0]} font={SERIF} color={K.milk}>
        <Falls t={t} at={PULL + 16} words={["Here", "till"]} />
      </Line>
      <Line p={L[1]} font={SERIF_I} color={K.crema}>
        <Falls t={t} at={PULL + 22} words={["February."]} />
      </Line>
    </div>
  );
};

function endLayout() {
  return layoutStack(
    [
      { text: "BRASK", font: WORDMARK, maxSize: 168, lineHeight: 1 },
      { text: "COFFEE · 14 CALDER ST", font: MONO, maxSize: 30, lineHeight: 1.1, gap: GAP.label, scaleBy: "max" },
      { text: "Mon to Sat · 7AM to 3PM", font: SANS, maxSize: 40, lineHeight: 1.1, gap: GAP.group },
      { block: { w: 620, h: 116 }, gap: GAP.group },
    ],
    { cy: 1270, maxWidth: 900 },
  );
}

const EndCopy: React.FC<{ t: number }> = ({ t }) => {
  const L = endLayout();
  const wm = blurIn(t, LIFT + 6, 8, 12);
  const det = inkUp(t, LIFT + 14, 8);
  const cta = ramp(t, LIFT + 20, 12, EASE.arrive);
  return (
    <>
      <Line p={L[0]} font={WORDMARK} color={K.milk} style={{ paddingLeft: "0.18em", filter: wm.filter, opacity: wm.opacity }}>BRASK</Line>
      <Line p={L[1]} font={MONO} color={K.crema} style={{ paddingLeft: "0.2em", opacity: wm.opacity }}>COFFEE · 14 CALDER ST</Line>
      <Line p={L[2]} font={SANS} color={`rgba(246,239,228,${det})`}>Mon to Sat · 7AM to 3PM</Line>
      {t >= LIFT + 20 ? (
        <div
          style={{
            position: "absolute",
            left: W / 2 - 310,
            top: L[3].inkTop,
            width: 620,
            height: 116,
            borderRadius: 58,
            background: K.crema,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: cta,
            transform: `scale(${0.94 + 0.06 * cta})`,
          }}
        >
          <span style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 40, color: K.ground }}>Order ahead · link in bio</span>
        </div>
      ) : null}
    </>
  );
};

// ─────────────────────────────────────────────── the reel

function reelCamera(t: number) {
  return camera(t, [
    { t: 0, x: 0, y: 0, scale: 1 },
    { t: PAN1 - 9, x: 0 },
    { t: PAN1 + 9, x: 1080 },
    { t: PAN2 - 9, x: 1080 },
    { t: PAN2 + 9, x: 2160 },
    { t: PULL - 4, x: 2160, scale: 1 },
    { t: PULL + 22, x: 1080 * PULL_S, y: PULL_Y, scale: PULL_S, ease: EASE.arrive },
    { t: LIFT - 2, x: 1080 * PULL_S, y: PULL_Y, scale: PULL_S },
    { t: LIFT + 18, x: 1080 * END_S, y: END_Y, scale: END_S, ease: EASE.arrive },
  ]);
}

export const BraskReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();
  const cam = reelCamera(t);
  // copy seams ride on the camera's vector: out to the left, in from the right
  const seam1 = t >= PAN1 - 10 && t < PAN1 + 13 ? cutTheCurve(t, PAN1, { dx: -260 }) : null;
  const seam2 = t >= PAN2 - 10 && t < PAN2 + 13 ? cutTheCurve(t, PAN2, { dx: -260 }) : null;
  const ride = (s: ReturnType<typeof cutTheCurve> | null): React.CSSProperties => (s ? { transform: `translateX(${s.x}px)`, opacity: s.opacity } : {});
  const pullOut = ramp(t, PULL - 4, 8, EASE.exit);
  return (
    <AbsoluteFill style={{ background: K.ground, overflow: "hidden" }}>
      <Cam cam={cam}>
        <World t={t} />
      </Cam>
      {/* warm window light from the top left, fixed to the lens */}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 70% at 18% 8%, rgba(255,214,160,0.13), rgba(0,0,0,0) 60%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 900, background: "linear-gradient(rgba(27,18,12,0), rgba(27,18,12,0.92) 38%)" }} />
      {t < MILK + 4 ? <OpenCopy t={t} /> : null}
      {t >= MILK && t < PAN1 ? (
        <div style={{ position: "absolute", inset: 0, ...ride(seam1) }}>
          <DrinkCopy t={t} i={0} entry="fall" at={MILK + 2} />
        </div>
      ) : null}
      {t >= PAN1 && t < PAN2 ? (
        <div style={{ position: "absolute", inset: 0, ...ride(seam1 ?? seam2) }}>
          <DrinkCopy t={t} i={1} entry="ride" at={PEEL} />
        </div>
      ) : null}
      {t >= PAN2 && t < PULL + 4 ? (
        <div style={{ position: "absolute", inset: 0, ...ride(seam2), opacity: (seam2 ? seam2.opacity : 1) * (1 - pullOut) }}>
          <DrinkCopy t={t} i={2} entry="ink" at={PAN2 + 4} />
        </div>
      ) : null}
      {t >= PULL ? <RowLabels t={t} cam={cam} /> : null}
      {t >= PULL && t < LIFT + 2 ? <HoldCopy t={t} /> : null}
      {t >= LIFT ? <EndCopy t={t} /> : null}
      <Grain opacity={0.07} />
      {muted ? null : <Audio src={staticFile("showcase/brask/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── poster (4:5)

export const BraskPoster: React.FC = () => {
  const PW = 1080;
  const PH = 1350;
  const S = 0.42;
  const xs = [205, 540, 875];
  const cy = 690;
  const done = PULL + 60;
  return (
    <AbsoluteFill style={{ background: K.ground, overflow: "hidden" }}>
      <svg width={PW} height={PH} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="brask-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
        </defs>
        <g transform={`translate(${PW / 2 - 540 * 0.8} ${-200}) scale(0.8)`} opacity={0.9}>
          <Counter beans={false} />
        </g>
        <TimeAt t={done}>
          <g transform={`translate(${xs[0]} ${cy}) scale(${S}) translate(${-CUPS[0]} ${-CUP_Y})`}>
            <LatteCup x={CUPS[0]} y={CUP_Y} t={done} id="p1" />
          </g>
          <g transform={`translate(${xs[1]} ${cy}) scale(${S}) translate(${-CUPS[1]} ${-CUP_Y})`}>
            <CortadoGlass x={CUPS[1]} y={CUP_Y} t={done} id="p2" />
          </g>
          <g transform={`translate(${xs[2]} ${cy}) scale(${S}) translate(${-CUPS[2]} ${-CUP_Y})`}>
            <ColdBrewGlass x={CUPS[2]} y={CUP_Y} t={b(19)} id="p3" />
          </g>
        </TimeAt>
      </svg>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 70% at 18% 8%, rgba(255,214,160,0.12), rgba(0,0,0,0) 60%)" }} />
      <div style={{ position: "absolute", top: 60, left: 64, right: 64, display: "flex", justifyContent: "space-between", fontFamily: FONT.mono, fontWeight: 500, fontSize: 26, letterSpacing: "0.2em", color: K.crema }}>
        <span>BRASK COFFEE</span>
        <span>WINTER MENU</span>
      </div>
      <div style={{ position: "absolute", top: 128, left: 0, right: 0, textAlign: "center", fontFamily: FONT.serif, fontSize: 140, lineHeight: 0.95, color: K.milk }}>
        Three new
        <br />
        <span style={{ fontStyle: "italic", color: K.crema }}>winter drinks.</span>
      </div>
      {DRINKS.map((d, i) => (
        <div key={i} style={{ position: "absolute", left: xs[i] - 160, width: 320, top: cy + 330 * S + 40, textAlign: "center" }}>
          <div style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 34, lineHeight: 1.2, color: K.milk }}>{d.short[0]}<br />{d.short[1]}</div>
          <div style={{ fontFamily: FONT.mono, fontWeight: 500, fontSize: 28, marginTop: 12, color: K.crema, letterSpacing: "0.06em" }}>{money(d.price)}</div>
        </div>
      ))}
      <div style={{ position: "absolute", left: 64, right: 64, bottom: 64, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 40 }}>
        <div style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 30, lineHeight: 1.35, color: K.cremaDim }}>
          Here till February.
          <br />
          Mon to Sat · 7AM to 3PM
          <br />
          14 Calder St
        </div>
        <div style={{ height: 84, padding: "0 34px", borderRadius: 42, background: K.crema, color: K.ground, fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, display: "flex", alignItems: "center", whiteSpace: "nowrap" }}>
          Order ahead · link in bio
        </div>
      </div>
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
