import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "@perplex/frames";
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
const Halftone: React.FC<{ clipId: string; x: number; y: number; w: number; h: number; pitch?: number; color: string; light?: [number, number]; falloff?: number }> = ({
  clipId,
  x,
  y,
  w,
  h,
  pitch = 15,
  color,
  light = [0.2, 0.1],
  falloff = 1.05,
}) => {
  const dots: React.ReactNode[] = [];
  for (let gy = 0; gy <= h; gy += pitch) {
    for (let gx = 0; gx <= w; gx += pitch) {
      const offset = (Math.round(gy / pitch) % 2) * (pitch / 2);
      const nx = (gx + offset) / w;
      const ny = gy / h;
      const shade = Math.min(1, Math.hypot(nx - light[0], ny - light[1]) * falloff);
      const r = (pitch / 2) * (0.28 + 0.78 * shade);
      dots.push(<circle key={`${gx}-${gy}`} cx={x + gx + offset} cy={y + gy} r={r} fill={color} />);
    }
  }
  return <g clipPath={`url(#${clipId})`}>{dots}</g>;
};

export const Croissant: React.FC<{ cx: number; cy: number; scale?: number; reg: number; id: string; paper?: string }> = ({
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
      <ellipse cx={cx + 12 * scale} cy={Math.max(...segs.map((q) => q.cy + q.ry * 0.62)) + 14 * scale} rx={300 * scale} ry={20 * scale} fill={O.blue} opacity={0.14} style={{ mixBlendMode: "multiply" }} />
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

const MONO_LABEL: React.CSSProperties = { fontFamily: FONT.mono, fontWeight: 500, fontSize: 26, letterSpacing: "0.14em" };

/* -------------------------------- Poster -------------------------------- */
// Headline reads across two plates: "Butter, folded" (blue) "27 times." (orange + blue).
export const OroPoster: React.FC = () => {
  const frame = useCurrentFrame();
  const reg = useRegistration(0);
  const stamp = progress(frame, 34, 18);
  return (
    <AbsoluteFill style={{ background: O.paper, overflow: "hidden" }}>
      <Paper />
      <div style={{ position: "absolute", top: 60, left: 64, right: 64, display: "flex", justifyContent: "space-between", ...MONO_LABEL, color: O.blue, mixBlendMode: "multiply" }}>
        <span>ORO BAKEHOUSE</span>
        <span>OPEN 7AM · GONE BY 11</span>
      </div>
      <div style={{ position: "absolute", top: 132, left: 58, fontFamily: FONT.serif, fontSize: 160, lineHeight: 0.92, letterSpacing: "-0.02em", color: O.blue, mixBlendMode: "multiply", transform: `translate(${-reg * 1.1}px, ${reg * 0.9}px)` }}>
        Butter,
        <br />
        <span style={{ fontStyle: "italic" }}>folded</span>
      </div>
      <div style={{ position: "absolute", top: 104, right: 52, textAlign: "right", mixBlendMode: "multiply" }}>
        <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 380, lineHeight: 0.8, letterSpacing: "-0.04em", color: O.orange, transform: `translate(${reg * 1.4}px, ${-reg * 0.8}px)` }}>27</div>
        <div style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: 72, lineHeight: 1, marginTop: 18, marginRight: 8, color: O.blue }}>times.</div>
      </div>
      <svg width={1080} height={1350} style={{ position: "absolute", inset: 0 }}>
        <Croissant cx={540} cy={560} scale={1.15} reg={reg} id="poster" />
      </svg>
      {/* price stamp: sits clear of the pastry, on the empty paper beside the right horn */}
      <div style={{ position: "absolute", left: 790, top: 890, width: 220, height: 220, borderRadius: 110, background: O.orange, mixBlendMode: "multiply", display: "grid", placeItems: "center", transform: `rotate(-12deg) scale(${0.6 + 0.4 * stamp})`, opacity: stamp }}>
        <div style={{ textAlign: "center", color: O.paper }}>
          <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 68, letterSpacing: "-0.035em", lineHeight: 1 }}>$4.50</div>
          <div style={{ ...MONO_LABEL, fontSize: 24, marginTop: 8 }}>EACH</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 64, right: 64, bottom: 64, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 40, color: O.blue, mixBlendMode: "multiply" }}>
        <div style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 32, lineHeight: 1.3, maxWidth: 540 }}>Three-day laminated dough. Cultured butter. Baked every morning at 5.</div>
        <div style={{ height: 84, padding: "0 34px", borderRadius: 42, background: O.blue, color: O.paper, fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, display: "flex", alignItems: "center", whiteSpace: "nowrap" }}>DM “BAKE” to pre-order</div>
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
      {/* halftone sun, orange plate: a decisive overprint behind "morning's", not a near miss */}
      <svg width={1080} height={1350} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="sun">
            <circle cx={820} cy={250} r={250} />
          </clipPath>
        </defs>
        <g style={{ mixBlendMode: "multiply" }} transform={`translate(${reg * 1.4} ${-reg * 0.8})`}>
          <Halftone clipId="sun" x={560} y={0} w={520} h={520} pitch={18} color={O.orange} light={[0.15, 0.85]} />
        </g>
      </svg>
      <div style={{ position: "absolute", left: 72, top: 72, color: O.blue, mixBlendMode: "multiply", transform: `translate(${-reg * 1.1}px, ${reg * 0.9}px)` }}>
        <div style={MONO_LABEL}>ORO BAKEHOUSE · MENU</div>
        <div style={{ fontFamily: FONT.serif, fontSize: 150, lineHeight: 0.92, marginTop: 40, letterSpacing: "-0.02em" }}>
          This <span style={{ fontStyle: "italic" }}>morning’s</span>
          <br />
          bake.
        </div>
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, top: 520, color: O.blue, mixBlendMode: "multiply" }}>
        {MENU.map((m, i) => {
          const p = progress(frame, 8 + i * 5, 20);
          return (
            <div key={m.name} style={{ display: "flex", alignItems: "baseline", gap: 18, padding: "28px 0", borderTop: `2px dashed ${O.blue}`, opacity: p, transform: `translateY(${(1 - p) * 18}px)` }}>
              <span style={{ ...MONO_LABEL, color: O.orange, width: 52 }}>{String(i + 1).padStart(2, "0")}</span>
              <span style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 46, letterSpacing: "-0.02em" }}>{m.name}</span>
              <span style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: 32, opacity: 0.8, flex: 1 }}>{m.note}</span>
              <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 46, letterSpacing: "-0.02em" }}>{m.price}</span>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, bottom: 64, display: "flex", justifyContent: "space-between", ...MONO_LABEL, color: O.blue, mixBlendMode: "multiply" }}>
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
  const steps = ["DM us “BAKE”", "Pick your box", "Collect it warm"];
  return (
    <AbsoluteFill style={{ background: O.blue, overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 60, left: 72, right: 72, display: "flex", justifyContent: "space-between", ...MONO_LABEL, color: O.paper }}>
        <span>ORO BAKEHOUSE</span>
        <span>PRE-ORDER</span>
      </div>
      <svg width={1080} height={1350} style={{ position: "absolute", inset: 0 }}>
        <Croissant cx={540} cy={210} scale={1.05} reg={reg} id="order" />
      </svg>
      <div style={{ position: "absolute", left: 72, right: 72, top: 690, color: O.paper }}>
        <div style={{ fontFamily: FONT.serif, fontSize: 118, lineHeight: 0.92, letterSpacing: "-0.02em" }}>
          Skip the <span style={{ fontStyle: "italic", color: O.orange }}>line.</span>
        </div>
        <div style={{ marginTop: 54 }}>
          {steps.map((s2, i) => (
            <div key={s2} style={{ display: "flex", alignItems: "center", gap: 28, padding: "22px 0", borderTop: "2px solid rgba(243,235,220,0.35)" }}>
              <span style={{ width: 58, height: 58, borderRadius: 29, background: O.orange, color: O.blue, display: "grid", placeItems: "center", fontFamily: FONT.display, fontWeight: 700, fontSize: 28 }}>{i + 1}</span>
              <span style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 48, letterSpacing: "-0.02em" }}>{s2}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, bottom: 64, ...MONO_LABEL, color: O.paper, opacity: 0.8 }}>ORDER BY 9PM · COLLECT 7 TO 11AM</div>
      <Grain opacity={0.18} blend="overlay" />
    </AbsoluteFill>
  );
};
