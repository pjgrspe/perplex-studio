import React from "react";
import { AbsoluteFill, Audio, Easing, interpolateColors, staticFile } from "@perplex/frames";
import { FONT, Grain } from "./shared";
import {
  blurIn,
  Cam,
  camera,
  crashZoom,
  cutTheCurve,
  EASE,
  type FontSpec,
  GAP,
  hash01,
  inkUp,
  layoutStack,
  measureLine,
  ramp,
  shake,
  type StackPlaced,
  useTime,
  waterfall,
} from "../studio/motion";

/**
 * VOLT RUN CLUB: fictional free community run club (energy dial: kinetic).
 * Use case: the club's Instagram / TikTok recruiting Reel (9:16). What it is, when, where and
 * how to join are all on screen; the CTA is "RSVP free · link in bio".
 * Grid: 128 BPM, one beat = 14.0625 frames. 38 beats = 534 frames = 17.8s.
 *
 * Shot plan (beats)
 *   0      Lockup on volt with the bolt raised. f7 HIT: the bolt strikes (flash + shake), "Free 10K." waterfalls in.
 *   1.5    "Every Thursday." lands; hold.
 *   4      seam  crash zoom INTO the "0" of 10K; its counter becomes the clock face (same Z sign).
 *   4-11   Clock: hands spin 4:00 -> 5:40 and land; "5:40 AM" focuses in; skyline windows switch
 *          on one by one ("Before the city wakes." acts out).
 *   11.5   seam  cut the curve upward: the clock exits up, the map arrives on the same vector.
 *   12-18  Route: the Bridge Loop draws; the camera follows the runner, stops stamp as it passes,
 *          km counter 0 -> 10. b17-19 the camera pulls back to the whole loop and arrives.
 *   19     stillness: half a beat of silence, nothing moves.
 *   20     HIT  match cut: the runner splits into the pack; "5'30" group pace.
 *   21-24  one runner drops back, the pack eases off and absorbs it: "Nobody gets dropped."
 *   26     seam  colour flood to white; the pack folds into two runners: "Bring a friend."
 *   30     seam  iris opens from the runners onto the end card: when, where, RSVP. Holds 3.75s.
 * Accent bars (punch / shake) only on f7, b4, b20 and b30. No per-beat punch.
 */
const V = { black: "#0A0A0A", volt: "#D4FF3A", white: "#F5F5F0", grey: "#2A2A2A", street: "#1A1A1A", river: "#16181A" };
export const VOLT_BPM = 128;
const BEAT = (30 * 60) / VOLT_BPM;
const b = (n: number) => Math.round(n * BEAT);
export const VOLT_FRAMES = b(38);
const W = 1080;
const H = 1920;

const DISPLAY: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: -0.035 };
const WIDE: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: 0.3 };
const MONO: FontSpec = { family: FONT.mono, weight: 500, letterSpacingEm: 0.24 };

const STRIKE = 7;
const CRASH = b(4);
const LAND = b(6.5);
const UP = b(11.5);
const DRAW0 = b(12);
const DRAW1 = b(18);
const HIT = b(20);
const FLOOD = b(26);
const IRIS = b(30);

// ─────────────────────────────────────────────── shared bits

const Bolt: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size * 1.4} viewBox="0 0 100 140" style={{ display: "block" }}>
    <polygon points="62,0 8,82 46,82 34,140 92,52 54,52" fill={color} />
  </svg>
);

const Line: React.FC<{ p: StackPlaced; font: FontSpec; color: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ p, font, color, children, style }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: p.top, textAlign: "center", fontFamily: font.family, fontWeight: font.weight, fontSize: p.size, lineHeight: p.lineHeight, letterSpacing: `${font.letterSpacingEm ?? 0}em`, color, whiteSpace: "nowrap", ...style }}>
    {children}
  </div>
);

/** Words of one line entering by waterfall; spaces stay real text so the measured width holds. */
const Falls: React.FC<{ t: number; at: number; words: string[]; roles: ("anchor" | "normal" | "light")[] }> = ({ t, at, words, roles }) => {
  const w = waterfall(t, at, roles);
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

// ─────────────────────────────────────────────── 1. hook

function hookLayout() {
  return layoutStack(
    [
      { block: { w: 60, h: 84 } },
      { text: "VOLT RUN CLUB", font: WIDE, maxSize: 46, lineHeight: 1, gap: GAP.label },
      { text: "Free 10K.", font: DISPLAY, maxSize: 250, lineHeight: 1, gap: GAP.section },
      { text: "Every Thursday.", font: DISPLAY, maxSize: 132, lineHeight: 1, gap: GAP.label },
    ],
    { cy: 800, maxWidth: 800 },
  );
}

const Hook: React.FC<{ t: number }> = ({ t }) => {
  const L = hookLayout();
  const strike = ramp(t, STRIKE - 4, 4, Easing.in(Easing.poly(3)));
  const flash = t >= STRIKE ? Math.exp(-(t - STRIKE) / 3) : 0;
  return (
    <>
      <div style={{ position: "absolute", left: W / 2 - 30, top: L[0].inkTop, transform: `translateY(${-90 * (1 - strike)}px) scale(${1 + 0.4 * flash})` }}>
        <Bolt size={60} color={V.black} />
      </div>
      <Line p={L[1]} font={WIDE} color={V.black} style={{ paddingLeft: "0.3em" }}>VOLT RUN CLUB</Line>
      <Line p={L[2]} font={DISPLAY} color={V.black}>
        {t >= STRIKE ? <Falls t={t} at={STRIKE} words={["Free", "10K."]} roles={["normal", "anchor"]} /> : null}
      </Line>
      <Line p={L[3]} font={DISPLAY} color={V.black}>
        {t >= b(1.5) ? <Falls t={t} at={b(1.5)} words={["Every", "Thursday."]} roles={["light", "normal"]} /> : null}
      </Line>
      <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: 0.55 * flash, mixBlendMode: "screen" }} />
    </>
  );
};

/** Centre of the "0" in "Free 10K." in frame coordinates: where the crash zoom lands. */
function zeroPoint() {
  const L = hookLayout();
  const p = L[2];
  const full = measureLine("Free 10K.", DISPLAY, p.size);
  const before = measureLine("Free 1", DISPLAY, p.size) + DISPLAY.letterSpacingEm! * p.size;
  const zero = measureLine("0", DISPLAY, p.size);
  return { x: W / 2 - full / 2 + before + zero / 2, y: p.inkTop + p.cap / 2, r: zero * 0.27 };
}

// ─────────────────────────────────────────────── 2. clock

function clockLayout() {
  return layoutStack(
    [
      { block: { w: 560, h: 560 } },
      { text: "5:40 AM", font: DISPLAY, maxSize: 200, lineHeight: 1, gap: GAP.label, scaleBy: "max" },
      { text: "Before the city wakes.", font: { family: FONT.sans, weight: 500 }, maxSize: 54, lineHeight: 1.1, gap: GAP.label },
    ],
    { cy: 760, maxWidth: 780 },
  );
}

const Clock: React.FC<{ t: number; from: { x: number; y: number; r: number } }> = ({ t, from }) => {
  const L = clockLayout();
  const cx = W / 2;
  const cy = L[0].inkTop + 280;
  const settle = ramp(t, CRASH, 14, EASE.arrive);
  const x = from.x + (cx - from.x) * settle;
  const y = from.y + (cy - from.y) * settle;
  const r = 280 * (0.82 + 0.18 * settle);
  const spin = ramp(t, CRASH + 2, LAND - CRASH - 2, EASE.arrive);
  const minutes = 240 + 100 * spin;
  const mA = (minutes % 60) * 6;
  const hA = (minutes / 60) * 30;
  const time = blurIn(t, LAND, 6, 10);
  const tag = inkUp(t, b(7.5), 6);
  const sk = shake(t, CRASH, 16);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translate(${sk.x}px, ${sk.y}px)` }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <circle cx={x} cy={y} r={r} fill={V.volt} />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const r0 = r * (i % 3 === 0 ? 0.78 : 0.84);
          return <line key={i} x1={x + Math.sin(a) * r0} y1={y - Math.cos(a) * r0} x2={x + Math.sin(a) * r * 0.92} y2={y - Math.cos(a) * r * 0.92} stroke={V.black} strokeWidth={i % 3 === 0 ? 12 : 6} strokeLinecap="round" opacity={settle} />;
        })}
        <g opacity={settle}>
          <line x1={x} y1={y} x2={x + Math.sin((hA * Math.PI) / 180) * r * 0.48} y2={y - Math.cos((hA * Math.PI) / 180) * r * 0.48} stroke={V.black} strokeWidth={22} strokeLinecap="round" />
          <line x1={x} y1={y} x2={x + Math.sin((mA * Math.PI) / 180) * r * 0.72} y2={y - Math.cos((mA * Math.PI) / 180) * r * 0.72} stroke={V.black} strokeWidth={14} strokeLinecap="round" />
          <circle cx={x} cy={y} r={18} fill={V.black} />
        </g>
      </svg>
      {t >= LAND ? (
        <Line p={L[1]} font={DISPLAY} color={V.white} style={{ filter: time.filter, opacity: 0.3 + 0.7 * time.opacity }}>
          5:40 <span style={{ color: V.volt }}>AM</span>
        </Line>
      ) : null}
      {t >= b(7.5) ? (
        <Line p={L[2]} font={{ family: FONT.sans, weight: 500 }} color={`rgba(245,245,240,${0.3 + 0.6 * tag})`}>Before the city wakes.</Line>
      ) : null}
      <Skyline t={t} />
    </div>
  );
};

const BUILDINGS = [
  [0, 150, 330], [150, 120, 420], [270, 170, 300], [440, 110, 480], [550, 160, 360], [710, 130, 440], [840, 120, 320], [960, 140, 400],
];
const Skyline: React.FC<{ t: number }> = ({ t }) => {
  const wake = ramp(t, b(6), b(5), EASE.linear);
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      {BUILDINGS.map(([x, w, h], bi) => {
        const top = H - h;
        const cols = Math.floor((w - 24) / 26);
        const rows = Math.floor((h - 40) / 40);
        return (
          <g key={bi}>
            <rect x={x} y={top} width={w - 6} height={h} fill="#141414" />
            {Array.from({ length: cols * rows }, (_, i) => {
              const c = i % cols;
              const r = Math.floor(i / cols);
              const on = hash01(bi * 97 + i, 3) < wake * 0.75;
              return <rect key={i} x={x + 14 + c * 26} y={top + 24 + r * 40} width={12} height={20} fill={on ? V.volt : "#1E1E1E"} opacity={on ? 0.85 : 1} />;
            })}
          </g>
        );
      })}
    </svg>
  );
};

// ─────────────────────────────────────────────── 3. route

const CTRL: [number, number][] = [
  [300, 1180], [330, 960], [520, 860], [760, 700], [800, 520], [600, 360], [420, 430], [380, 620], [560, 760], [820, 880], [800, 1060], [560, 1240],
];
/** Closed Catmull-Rom loop through CTRL, sampled densely with cumulative length. */
const ROUTE = (() => {
  const n = CTRL.length;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p0 = CTRL[(i - 1 + n) % n];
    const p1 = CTRL[i];
    const p2 = CTRL[(i + 1) % n];
    const p3 = CTRL[(i + 2) % n];
    for (let s = 0; s < 40; s++) {
      const u = s / 40;
      const u2 = u * u;
      const u3 = u2 * u;
      const f = (a: number, b1: number, c: number, d: number) => 0.5 * (2 * b1 + (-a + c) * u + (2 * a - 5 * b1 + 4 * c - d) * u2 + (-a + 3 * b1 - 3 * c + d) * u3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(pts[0]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, len, total: len[len.length - 1] };
})();
function routeAt(f: number) {
  const d = Math.min(1, Math.max(0, f)) * ROUTE.total;
  let i = 1;
  while (i < ROUTE.len.length - 1 && ROUTE.len[i] < d) i++;
  const a = ROUTE.pts[i - 1];
  const c = ROUTE.pts[i];
  const k = (d - ROUTE.len[i - 1]) / Math.max(1e-6, ROUTE.len[i] - ROUTE.len[i - 1]);
  return { x: a[0] + (c[0] - a[0]) * k, y: a[1] + (c[1] - a[1]) * k };
}
const fracOf = (idx: number) => ROUTE.len[idx * 40] / ROUTE.total;
const STOPS = [
  { f: 0, label: "PIER 9", side: -1 },
  { f: fracOf(4), label: "BRIDGE", side: 1 },
  { f: fracOf(10), label: "MARKET ST", side: 1 },
];
const runF = (t: number) => ramp(t, DRAW0, DRAW1 - DRAW0, EASE.travel);

const MapWorld: React.FC<{ t: number }> = ({ t }) => {
  const f = runF(t);
  const dot = routeAt(f);
  const upto = ROUTE.pts.filter((_, i) => ROUTE.len[i] <= f * ROUTE.total).map((p) => p.join(",")).join(" ") + ` ${dot.x},${dot.y}`;
  const all = ROUTE.pts.map((p) => p.join(",")).join(" ");
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      {Array.from({ length: 30 }, (_, i) => -900 + i * 130).map((v) => (
        <g key={v}>
          <line x1={v} y1={-1200} x2={v + 500} y2={3200} stroke={V.street} strokeWidth={4} />
          <line x1={-1200} y1={v + 300} x2={2400} y2={v - 200} stroke={V.street} strokeWidth={4} />
        </g>
      ))}
      <polygon points="-1200,-266 2400,1414 2400,1554 -1200,-126" fill={V.river} />
      <polyline points={all} fill="none" stroke={V.grey} strokeWidth={10} strokeLinejoin="round" />
      <polyline points={upto} fill="none" stroke={V.volt} strokeWidth={14} strokeLinejoin="round" strokeLinecap="round" />
      {STOPS.map((s) => {
        const p = routeAt(s.f);
        const reached = s.f === 0 ? t >= DRAW0 - 4 : f >= s.f;
        if (!reached) return null;
        const tReach = s.f === 0 ? DRAW0 - 4 : firstFrame(s.f);
        const k = Easing.out(Easing.back(2))(Math.min(1, (t - tReach) / 8));
        const ring = ramp(t, tReach, 14, EASE.arrive);
        return (
          <g key={s.label}>
            <circle cx={p.x} cy={p.y} r={22 + 40 * ring} fill="none" stroke={V.volt} strokeWidth={4} opacity={1 - ring} />
            <circle cx={p.x} cy={p.y} r={22 * k} fill={V.black} stroke={V.volt} strokeWidth={8} />
          </g>
        );
      })}
      {t >= DRAW0 - 4 ? (
        <>
          <circle cx={dot.x} cy={dot.y} r={34} fill={V.volt} opacity={0.25} />
          <circle cx={dot.x} cy={dot.y} r={18} fill={V.volt} stroke={V.black} strokeWidth={5} />
        </>
      ) : null}
    </svg>
  );
};
/**
 * Stop labels live in SCREEN space, placed through the camera transform every frame: SVG text
 * with letter-spacing inside a scaling camera jumped off its anchor on some frames in Chrome,
 * and screen-space labels also stay one crisp size through the zoom.
 */
const StopLabels: React.FC<{ t: number; cam: { x: number; y: number; scale: number } }> = ({ t, cam }) => {
  const f = runF(t);
  const toScreen = (p: { x: number; y: number }) => ({ x: W / 2 + (p.x - W / 2) * cam.scale - cam.x, y: H / 2 + (p.y - H / 2) * cam.scale - cam.y });
  return (
    <>
      {STOPS.map((s) => {
        const reached = s.f === 0 ? t >= DRAW0 - 4 : f >= s.f;
        if (!reached) return null;
        const tReach = s.f === 0 ? DRAW0 - 4 : firstFrame(s.f);
        const k = ramp(t, tReach + 2, 6, EASE.arrive);
        const p = toScreen(routeAt(s.f));
        const off = 22 * cam.scale + 22;
        return (
          <div key={s.label} style={{ position: "absolute", top: p.y - 20, height: 40, lineHeight: "40px", whiteSpace: "nowrap", fontFamily: FONT.mono, fontWeight: 500, fontSize: 34, letterSpacing: "0.18em", color: V.white, opacity: k, ...(s.side < 0 ? { right: W - (p.x - off) } : { left: p.x + off }) }}>
            {s.label}
          </div>
        );
      })}
    </>
  );
};

/** First frame at which the runner reaches route fraction f. */
function firstFrame(f: number) {
  for (let t = DRAW0; t <= DRAW1; t++) if (runF(t) >= f) return t;
  return DRAW1;
}

const RouteScene: React.FC<{ t: number }> = ({ t }) => {
  const S = 1.45;
  const dotAt = (tt: number) => routeAt(runF(tt));
  const follow = (tt: number) => {
    const d = dotAt(tt);
    return { x: (d.x - W / 2) * S, y: (d.y - H / 2) * S, scale: S };
  };
  // follow the runner tightly, then pull back to the whole loop and arrive
  const cam =
    t < b(17)
      ? { ...follow(t), rotate: 0 }
      : camera(t, [
          { t: b(17), ...follow(b(17)) },
          // whole loop (world bbox 300-820 x 360-1240) centred below the title and counter
          { t: b(19), x: (560 - W / 2) * 0.8, y: (800 - H / 2) * 0.8 - 40, scale: 0.8, ease: EASE.arrive },
        ]);
  const km = (10 * runF(t)).toFixed(1);
  const ttl = inkUp(t, UP + 6, 6);
  return (
    <>
      <Cam cam={cam}>
        <MapWorld t={t} />
      </Cam>
      <StopLabels t={t} cam={cam} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 640, background: `linear-gradient(180deg, ${V.black} 62%, rgba(10,10,10,0))` }} />
      <div style={{ position: "absolute", left: 120, top: 300, fontFamily: FONT.mono, fontWeight: 500, fontSize: 34, letterSpacing: "0.24em", color: `rgba(212,255,58,${0.3 + 0.7 * ttl})` }}>THE BRIDGE LOOP</div>
      <div style={{ position: "absolute", left: 120, top: 362, display: "flex", alignItems: "baseline", gap: 18 }}>
        <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 150, letterSpacing: "-0.035em", color: V.white, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{km}</span>
        <span style={{ fontFamily: FONT.mono, fontWeight: 500, fontSize: 40, letterSpacing: "0.2em", color: V.volt }}>KM</span>
      </div>
    </>
  );
};

// ─────────────────────────────────────────────── 4. pack and 5. friend

function paceLayout() {
  return layoutStack(
    [
      { text: "GROUP PACE PER KM", font: MONO, maxSize: 34, lineHeight: 1 },
      { text: "5′30″", font: DISPLAY, maxSize: 300, lineHeight: 1, gap: GAP.eyebrow, scaleBy: "max" },
      { block: { w: 640, h: 170 }, gap: GAP.group },
      { text: "Nobody gets dropped.", font: DISPLAY, maxSize: 96, lineHeight: 1, gap: GAP.group },
    ],
    { cy: 780, maxWidth: 760 },
  );
}

const PACK = Array.from({ length: 11 }, (_, i) => ({ x: (i % 4) * 92 - 138 + (Math.floor(i / 4) % 2) * 46, y: Math.floor(i / 4) * 62 - 62 }));

const Pack: React.FC<{ t: number; ground: string }> = ({ t, ground }) => {
  const L = paceLayout();
  const lane = L[2];
  const cx = W / 2;
  const cy = lane.inkTop + 85;
  const from = routeAt(1);
  const burst = ramp(t, HIT, 10, EASE.arriveHard);
  const lag = ramp(t, b(21), b(1.5), EASE.travel) * (1 - ramp(t, b(23), b(1.2), EASE.arrive));
  const fold = ramp(t, FLOOD, 14, EASE.arrive);
  const friendY = 700;
  const friends = [{ x: cx - 70, y: friendY }, { x: cx + 70, y: friendY }];
  const dash = (t * 9) % 80;
  const inkOf = interpolateColors(fold, [0, 1], [V.volt, V.black]);
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      <g opacity={1 - fold}>
        <line x1={120 - dash} x2={1000} y1={cy + 130} y2={cy + 130} stroke={V.grey} strokeWidth={6} strokeDasharray="40 40" />
      </g>
      {PACK.map((p, i) => {
        const isLag = i === PACK.length - 1;
        const bob = Math.sin((t / BEAT) * Math.PI * 2 + i * 1.3) * 5 * (1 - fold);
        const hx = from.x + (cx + p.x - (isLag ? 210 * lag : 0) - from.x) * burst;
        const hy = from.y + (cy + p.y - from.y) * burst + bob;
        const target = friends[i % 2];
        const x = hx + (target.x - hx) * fold;
        const y = hy + (target.y - hy) * fold;
        const r = 20 * (1 - fold) + (i < 2 ? 46 : 0) * fold;
        if (r < 0.5) return null;
        const fill = i === 0 ? V.volt : inkOf;
        return <circle key={i} cx={x} cy={y} r={r} fill={fill} stroke={i === 0 && fold > 0 ? V.black : ground} strokeWidth={i === 0 && fold > 0 ? 6 * fold : 4} />;
      })}
    </svg>
  );
};

const PackType: React.FC<{ t: number }> = ({ t }) => {
  const L = paceLayout();
  const fold = ramp(t, FLOOD, 8, EASE.exit);
  const label = inkUp(t, HIT + 4, 6);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - fold }}>
      <Line p={L[0]} font={MONO} color={`rgba(245,245,240,${0.3 + 0.6 * label})`} style={{ paddingLeft: "0.24em" }}>GROUP PACE PER KM</Line>
      <Line p={L[1]} font={DISPLAY} color={V.volt}>
        <Falls t={t} at={HIT} words={["5′30″"]} roles={["anchor"]} />
      </Line>
      {t >= b(23.6) ? (
        <Line p={L[3]} font={DISPLAY} color={V.white}>
          <Falls t={t} at={b(23.6)} words={["Nobody", "gets", "dropped."]} roles={["light", "normal", "anchor"]} />
        </Line>
      ) : null}
    </div>
  );
};

const FriendType: React.FC<{ t: number }> = ({ t }) => {
  const L = layoutStack([{ block: { w: 300, h: 100 } }, { text: "Bring a friend.", font: DISPLAY, maxSize: 170, lineHeight: 1, gap: GAP.group }], { cy: 760, maxWidth: 800 });
  return t >= b(26.6) ? (
    <Line p={L[1]} font={DISPLAY} color={V.black}>
      <Falls t={t} at={b(26.6)} words={["Bring", "a", "friend."]} roles={["normal", "light", "anchor"]} />
    </Line>
  ) : null;
};

// ─────────────────────────────────────────────── 6. end card

function endLayout() {
  return layoutStack(
    [
      { block: { w: 80, h: 112 } },
      { text: "VOLT", font: DISPLAY, maxSize: 270, lineHeight: 1, gap: GAP.label },
      { text: "RUN CLUB", font: WIDE, maxSize: 62, lineHeight: 1, gap: GAP.lockup },
      { text: "Thursdays · 5:40 AM · Pier 9", font: { family: FONT.sans, weight: 600 }, maxSize: 46, lineHeight: 1.1, gap: GAP.group },
      { block: { w: 600, h: 120 }, gap: GAP.group },
    ],
    { cy: 800, maxWidth: 700 },
  );
}

const EndCard: React.FC<{ t: number }> = ({ t }) => {
  const L = endLayout();
  const s = t - IRIS;
  const wm = blurIn(t, IRIS + 4, 6, 10);
  const det = inkUp(t, IRIS + 12, 6);
  const cta = ramp(t, IRIS + 18, 10, EASE.arrive);
  return (
    <>
      <div style={{ position: "absolute", left: W / 2 - 40, top: L[0].inkTop, transform: `rotate(${-8 * (1 - ramp(t, IRIS, 12, EASE.arrive))}deg)` }}>
        <Bolt size={80} color={V.black} />
      </div>
      <Line p={L[1]} font={DISPLAY} color={V.black} style={{ filter: wm.filter, opacity: 0.3 + 0.7 * wm.opacity }}>VOLT</Line>
      <Line p={L[2]} font={WIDE} color={V.black} style={{ paddingLeft: "0.3em", filter: wm.filter, opacity: 0.3 + 0.7 * wm.opacity }}>RUN CLUB</Line>
      <Line p={L[3]} font={{ family: FONT.sans, weight: 600 }} color={`rgba(10,10,10,${0.25 + 0.75 * det})`}>Thursdays · 5:40 AM · Pier 9</Line>
      {s >= 18 ? (
        <div style={{ position: "absolute", left: W / 2 - 300, top: L[4].inkTop, width: 600, height: 120, borderRadius: 60, background: V.black, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${0.94 + 0.06 * cta})` }}>
          <span style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 40, color: V.volt }}>RSVP free · link in bio</span>
        </div>
      ) : null}
    </>
  );
};

// ─────────────────────────────────────────────── the reel

export const VoltReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();
  const z = zeroPoint();
  const zoom = crashZoom(t, CRASH, 7);
  const pushBlur = t >= CRASH - 6 && t < CRASH ? 10 * ramp(t, CRASH - 6, 6, EASE.exit) : 0;
  const hookShake = shake(t, STRIKE, 12);

  const ground =
    t < CRASH ? V.volt : t < FLOOD ? V.black : t < IRIS ? interpolateColors(ramp(t, FLOOD, 12, EASE.travel), [0, 1], [V.black, V.white]) : V.white;

  // seam at UP: clock leaves upward, the map arrives on the same vector
  const up = t >= UP - 10 && t < UP + 13 ? cutTheCurve(t, UP, { dx: 0, dy: -260 }) : null;
  const friendDot = { x: W / 2 - 70, y: 700 };
  const irisR = 2300 * ramp(t, IRIS - 2, 14, Easing.in(Easing.poly(2)));
  return (
    <AbsoluteFill style={{ background: ground, overflow: "hidden" }}>
      {t < CRASH ? (
        <div style={{ position: "absolute", inset: 0, transformOrigin: `${z.x}px ${z.y}px`, transform: `translate(${hookShake.x}px, ${hookShake.y}px) scale(${zoom})`, filter: pushBlur ? `blur(${pushBlur}px)` : undefined }}>
          <Hook t={t} />
        </div>
      ) : null}
      {t >= CRASH && t < UP ? (
        <div style={{ position: "absolute", inset: 0, transform: up ? `translateY(${up.y}px)` : undefined, opacity: up ? up.opacity : 1 }}>
          <Clock t={t} from={{ x: z.x, y: z.y, r: z.r * 7 }} />
        </div>
      ) : null}
      {t >= UP && t < HIT ? (
        <div style={{ position: "absolute", inset: 0, transform: up ? `translateY(${up.y}px)` : undefined, opacity: up ? up.opacity : 1 }}>
          <RouteScene t={t} />
        </div>
      ) : null}
      {t >= HIT && t < IRIS + 16 ? (
        <>
          <Pack t={t} ground={ground} />
          {t < FLOOD + 10 ? <PackType t={t} /> : null}
          {t >= FLOOD ? <FriendType t={t} /> : null}
        </>
      ) : null}
      {t >= IRIS - 2 ? (
        <div style={{ position: "absolute", inset: 0, background: V.volt, clipPath: `circle(${irisR}px at ${friendDot.x}px ${friendDot.y}px)` }}>
          <EndCard t={t} />
        </div>
      ) : null}
      <Grain opacity={0.08} />
      {muted ? null : <Audio src={staticFile("showcase/volt/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};
