import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { FONT, Grain, prng, progress } from "./shared";

/**
 * ORO BAKEHOUSE — fictional neighborhood bakery (energy dial: tactile).
 * Two-ink risograph system drawn entirely in SVG: blue + fluorescent orange, multiplied on
 * uncoated paper, with code-generated halftones and a little misregistration.
 */
const O = {
  paper: "#F3EBDC",
  blue: "#1F5FBF",
  orange: "#FF6A2B",
  ink: "#1B2A4A",
};

type Seg = { cx: number; cy: number; rx: number; ry: number; rot: number; depth: number };

/**
 * Croissant = 7 laminated dough segments along a downward crescent. Drawn back-to-front
 * (horns first, belly last) so each segment occludes the one behind it like real pastry.
 */
function croissantSegments(cx: number, cy: number, scale = 1): Seg[] {
  const R = 300 * scale;
  const RX = [92, 80, 60, 40];
  const RY = [138, 118, 92, 60];
  return [-3, -2, -1, 0, 1, 2, 3]
    .map((i) => {
      const th = i * 0.34;
      const a = Math.abs(i);
      return {
        cx: cx + R * Math.sin(th),
        cy: cy + R * (1 - Math.cos(th)) * 1.15 - (a === 0 ? 8 * scale : 0),
        rx: RX[a] * scale,
        ry: RY[a] * scale,
        rot: th * 0.62 * (180 / Math.PI),
        depth: a,
      };
    })
    .sort((p, q) => q.depth - p.depth);
}

/** Ordered halftone dots inside a clip: dot size follows a diagonal light falloff. */
const Halftone: React.FC<{ clipId: string; x: number; y: number; w: number; h: number; pitch?: number; color: string; light?: [number, number] }> = ({
  clipId,
  x,
  y,
  w,
  h,
  pitch = 15,
  color,
  light = [0.2, 0.1],
}) => {
  const dots: React.ReactNode[] = [];
  for (let gy = 0; gy <= h; gy += pitch) {
    for (let gx = 0; gx <= w; gx += pitch) {
      const offset = (Math.round(gy / pitch) % 2) * (pitch / 2);
      const nx = (gx + offset) / w;
      const ny = gy / h;
      const shade = Math.min(1, Math.hypot(nx - light[0], ny - light[1]) * 1.05);
      const r = (pitch / 2) * (0.28 + 0.78 * shade);
      dots.push(<circle key={`${gx}-${gy}`} cx={x + gx + offset} cy={y + gy} r={r} fill={color} />);
    }
  }
  return <g clipPath={`url(#${clipId})`}>{dots}</g>;
};

const Croissant: React.FC<{ cx: number; cy: number; scale?: number; reg: number; id: string; paper?: string }> = ({
  cx,
  cy,
  scale = 1,
  reg,
  id,
  paper = O.paper,
}) => {
  const segs = croissantSegments(cx, cy, scale);
  const ox = reg * 1.4;
  const oy = reg * -0.8;
  const bx = reg * -1.1;
  const by = reg * 0.9;
  return (
    <>
      <defs>
        {segs.map((s, i) => (
          <clipPath key={i} id={`${id}-seg-${i}`}>
            <ellipse cx={s.cx + ox} cy={s.cy + oy} rx={s.rx} ry={s.ry} transform={`rotate(${s.rot} ${s.cx + ox} ${s.cy + oy})`} />
          </clipPath>
        ))}
      </defs>
      {/* soft cast shadow, blue plate */}
      <ellipse cx={cx + 16 * scale} cy={cy + 292 * scale} rx={300 * scale} ry={22 * scale} fill={O.blue} opacity={0.14} style={{ mixBlendMode: "multiply" }} />
      {segs.map((s, i) => {
        const shade = 0.25 + s.depth * 0.06;
        return (
          <g key={i}>
            {/* knock-out so the segment in front hides the one behind */}
            <ellipse cx={s.cx} cy={s.cy} rx={s.rx + 4 * scale} ry={s.ry + 4 * scale} transform={`rotate(${s.rot} ${s.cx} ${s.cy})`} fill={paper} />
            {/* orange plate: flat tint + halftone shading, darker toward the horns */}
            <g style={{ mixBlendMode: "multiply" }}>
              <ellipse cx={s.cx + ox} cy={s.cy + oy} rx={s.rx} ry={s.ry} transform={`rotate(${s.rot} ${s.cx + ox} ${s.cy + oy})`} fill={O.orange} opacity={0.5} />
              <Halftone
                clipId={`${id}-seg-${i}`}
                x={s.cx + ox - s.ry - 10}
                y={s.cy + oy - s.ry - 10}
                w={s.ry * 2 + 20}
                h={s.ry * 2 + 20}
                pitch={13 * scale}
                color={O.orange}
                light={[shade, 0.05]}
              />
            </g>
            {/* blue plate: contour + lamination lines that follow the segment's curve */}
            <g style={{ mixBlendMode: "multiply" }} fill="none" stroke={O.blue} strokeLinecap="round" transform={`translate(${bx} ${by}) rotate(${s.rot} ${s.cx} ${s.cy})`}>
              <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} strokeWidth={6.5 * scale} />
              {[-0.55, 0, 0.55].map((k) => (
                <path
                  key={k}
                  d={`M ${s.cx + s.rx * k} ${s.cy - s.ry * 0.82} Q ${s.cx + s.rx * k * 1.35} ${s.cy} ${s.cx + s.rx * k} ${s.cy + s.ry * 0.82}`}
                  strokeWidth={3 * scale}
                />
              ))}
            </g>
          </g>
        );
      })}
    </>
  );
};

/** Paper: warm stock + deterministic fiber speckle. */
const Paper: React.FC<{ seed?: number }> = ({ seed = 7 }) => {
  const rnd = prng(seed);
  const specks = Array.from({ length: 260 }, (_, i) => ({
    x: rnd() * 1080,
    y: rnd() * 1350,
    r: 0.6 + rnd() * 1.6,
    o: 0.08 + rnd() * 0.18,
    k: i,
  }));
  return (
    <svg width={1080} height={1350} style={{ position: "absolute", inset: 0 }}>
      <rect width={1080} height={1350} fill={O.paper} />
      {specks.map((s) => (
        <circle key={s.k} cx={s.x} cy={s.y} r={s.r} fill="#7A5B3A" opacity={s.o} />
      ))}
    </svg>
  );
};

/** Misregistration offset: big while the "drum" spins up, settles to a realistic 2px. */
function useRegistration(start = 0) {
  const frame = useCurrentFrame();
  const p = progress(frame, start, 40);
  return interpolate(p, [0, 1], [26, 2]);
}

/* -------------------------------- Poster -------------------------------- */
export const OroPoster: React.FC = () => {
  const frame = useCurrentFrame();
  const reg = useRegistration(0);
  const stamp = progress(frame, 34, 18);
  return (
    <AbsoluteFill style={{ background: O.paper, overflow: "hidden" }}>
      <Paper />
      <div
        style={{
          position: "absolute",
          top: 64,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          fontFamily: FONT.mono,
          fontSize: 22,
          letterSpacing: "0.16em",
          color: O.blue,
          mixBlendMode: "multiply",
        }}
      >
        <span>ORO BAKEHOUSE</span>
        <span>OPEN 7AM — GONE BY 11</span>
      </div>

      {/* headline, blue plate */}
      <div
        style={{
          position: "absolute",
          top: 128,
          left: 58,
          fontFamily: FONT.serif,
          fontSize: 168,
          lineHeight: 0.9,
          letterSpacing: "-0.02em",
          color: O.blue,
          mixBlendMode: "multiply",
          transform: `translate(${-reg * 1.1}px, ${reg * 0.9}px)`,
        }}
      >
        Butter,
        <br />
        <span style={{ fontStyle: "italic" }}>folded</span>
      </div>
      {/* giant 27, orange plate */}
      <div
        style={{
          position: "absolute",
          top: 98,
          right: 40,
          fontFamily: FONT.display,
          fontWeight: 700,
          fontSize: 430,
          lineHeight: 0.8,
          letterSpacing: "-0.07em",
          color: O.orange,
          mixBlendMode: "multiply",
          transform: `translate(${reg * 1.4}px, ${-reg * 0.8}px)`,
        }}
      >
        27
      </div>
      <div
        style={{
          position: "absolute",
          top: 452,
          right: 64,
          fontFamily: FONT.serif,
          fontStyle: "italic",
          fontSize: 64,
          color: O.blue,
          mixBlendMode: "multiply",
        }}
      >
        times.
      </div>

      <svg width={1080} height={1350} style={{ position: "absolute", inset: 0 }}>
        <Croissant cx={540} cy={640} scale={1.25} reg={reg} id="poster" />
      </svg>

      {/* price stamp */}
      <div
        style={{
          position: "absolute",
          left: 74,
          top: 1010,
          width: 210,
          height: 210,
          borderRadius: 105,
          background: O.orange,
          mixBlendMode: "multiply",
          display: "grid",
          placeItems: "center",
          transform: `rotate(-12deg) scale(${0.6 + 0.4 * stamp})`,
          opacity: stamp,
        }}
      >
        <div style={{ textAlign: "center", color: O.paper }}>
          <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 66, letterSpacing: "-0.04em", lineHeight: 1 }}>$4.50</div>
          <div style={{ fontFamily: FONT.mono, fontSize: 16, letterSpacing: "0.2em", marginTop: 6 }}>EACH</div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 64,
          right: 64,
          bottom: 60,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          color: O.blue,
          mixBlendMode: "multiply",
        }}
      >
        <div style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 30, lineHeight: 1.25, maxWidth: 560 }}>
          Three-day laminated dough. Cultured butter. Baked every morning at 5.
        </div>
        <div style={{ fontFamily: FONT.mono, fontSize: 20, letterSpacing: "0.16em", textAlign: "right" }}>
          DM “BAKE”
          <br />
          TO PRE-ORDER
        </div>
      </div>
      <Grain opacity={0.16} blend="multiply" />
    </AbsoluteFill>
  );
};

/* --------------------------------- Menu --------------------------------- */
const MENU = [
  { name: "Croissant", note: "cultured butter", price: "4.50" },
  { name: "Pain au chocolat", note: "two batons, 70%", price: "5.00" },
  { name: "Morning bun", note: "orange zest, demerara", price: "5.25" },
  { name: "Cardamom knot", note: "a Thursday thing", price: "5.50" },
  { name: "Olive oil focaccia", note: "by the slab", price: "7.00" },
  { name: "Country loaf", note: "48h ferment", price: "9.00" },
];

export const OroMenu: React.FC = () => {
  const frame = useCurrentFrame();
  const reg = useRegistration(0);
  return (
    <AbsoluteFill style={{ background: O.paper, overflow: "hidden" }}>
      <Paper seed={21} />
      {/* halftone sun, orange plate */}
      <svg width={1080} height={1350} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="sun">
            <circle cx={950} cy={170} r={240} />
          </clipPath>
        </defs>
        <g style={{ mixBlendMode: "multiply" }} transform={`translate(${reg * 1.4} ${-reg * 0.8})`}>
          <Halftone clipId="sun" x={600} y={-50} w={520} h={520} pitch={18} color={O.orange} light={[0.15, 0.85]} />
        </g>
      </svg>

      <div style={{ position: "absolute", left: 72, top: 80, color: O.blue, mixBlendMode: "multiply", transform: `translate(${-reg * 1.1}px, ${reg * 0.9}px)` }}>
        <div style={{ fontFamily: FONT.mono, fontSize: 22, letterSpacing: "0.18em" }}>ORO BAKEHOUSE — MENU</div>
        <div style={{ fontFamily: FONT.serif, fontSize: 150, lineHeight: 0.9, marginTop: 34, letterSpacing: "-0.02em" }}>
          This <span style={{ fontStyle: "italic" }}>morning’s</span>
          <br />
          bake.
        </div>
      </div>

      <div style={{ position: "absolute", left: 72, right: 72, top: 520, color: O.blue, mixBlendMode: "multiply" }}>
        {MENU.map((m, i) => {
          const p = progress(frame, 8 + i * 5, 20);
          return (
            <div
              key={m.name}
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 18,
                padding: "30px 0",
                borderTop: `2px dashed ${O.blue}`,
                opacity: p,
                transform: `translateY(${(1 - p) * 18}px)`,
              }}
            >
              <span style={{ fontFamily: FONT.mono, fontSize: 20, color: O.orange, width: 42 }}>{String(i + 1).padStart(2, "0")}</span>
              <span style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 46, letterSpacing: "-0.02em" }}>{m.name}</span>
              <span style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: 32, opacity: 0.8, flex: 1 }}>{m.note}</span>
              <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 46, letterSpacing: "-0.02em" }}>{m.price}</span>
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          left: 72,
          right: 72,
          bottom: 64,
          display: "flex",
          justifyContent: "space-between",
          fontFamily: FONT.mono,
          fontSize: 20,
          letterSpacing: "0.16em",
          color: O.blue,
          mixBlendMode: "multiply",
        }}
      >
        <span>PRE-ORDER BY 9PM THE NIGHT BEFORE</span>
        <span style={{ color: O.orange }}>DM “BAKE”</span>
      </div>
      <Grain opacity={0.16} blend="multiply" />
    </AbsoluteFill>
  );
};

/* ------------------------------ Order card ------------------------------ */
export const OroOrder: React.FC = () => {
  const reg = useRegistration(0);
  const steps = ["DM us “BAKE”", "Pick your box", "Collect warm at 7"];
  return (
    <AbsoluteFill style={{ background: O.blue, overflow: "hidden" }}>
      <svg width={1080} height={1350} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="order-croissant-area">
            <rect x={0} y={0} width={1080} height={1350} />
          </clipPath>
        </defs>
        <g opacity={0.95}>
          <Croissant cx={540} cy={250} scale={1.05} reg={reg} id="order" />
        </g>
      </svg>
      <div style={{ position: "absolute", left: 72, right: 72, top: 690, color: O.paper }}>
        <div style={{ fontFamily: FONT.serif, fontSize: 118, lineHeight: 0.92, letterSpacing: "-0.02em" }}>
          Skip the <span style={{ fontStyle: "italic", color: O.orange }}>line.</span>
        </div>
        <div style={{ marginTop: 54, display: "flex", flexDirection: "column", gap: 0 }}>
          {steps.map((s, i) => (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: 28, padding: "22px 0", borderTop: `2px solid rgba(243,235,220,0.35)` }}>
              <span
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 29,
                  background: O.orange,
                  color: O.blue,
                  display: "grid",
                  placeItems: "center",
                  fontFamily: FONT.display,
                  fontWeight: 700,
                  fontSize: 28,
                }}
              >
                {i + 1}
              </span>
              <span style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 48, letterSpacing: "-0.02em" }}>{s}</span>
            </div>
          ))}
        </div>
      </div>
      <Grain opacity={0.18} blend="overlay" />
    </AbsoluteFill>
  );
};
