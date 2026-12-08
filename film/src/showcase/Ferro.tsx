import React from "react";
import { AbsoluteFill, Audio, Easing, staticFile } from "@perplex/frames";
import { FONT } from "./shared";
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
  letters,
  measureLine,
  ramp,
  slotRoll,
  TimeAt,
  useTime,
} from "../studio/motion";

/**
 * FERRO: fictional strength-training app (energy dial: kinetic).
 * Use case: an App Store preview video (886x1920, the 6.5" iPhone size) plus three App Store
 * screenshots (1290x2796) cut from the same frames. The product idea in one line: log how a set
 * felt, and the next set's weight adjusts.
 * Grid: 128.57 BPM, one beat = 14 frames. 42 beats = 588 frames = 19.6s (Apple allows 15-30s).
 *
 * Shot plan (beats)
 *   0-5    Today screen: the workout card, a touch travels to Start workout.
 *   5      seam  iOS push: the tap causes it; Today parallaxes left, the logger slides in.
 *   6-9    Logger: Bench press, 60 kg x 8. Touch taps Log set.
 *   9      seam  sheet rises on the drawer curve ("How did that set feel?"); camera pushes in.
 *   11-13  Drag: the thumb and the touch ride ONE continuous curve from RPE 7 to 9.5.
 *   15     Save tap. Half a beat of silence in the score while the sheet drops.
 *   16     HIT  slot roll 60 -> 57.5 lands; chip pops; coach note inks in. Camera on the weight.
 *   22-23  touch taps the history icon; seam: iris opens from that icon.
 *   23-32  Progress: +12 kg counter, the 1RM line draws, end dot pops, tiles ink in.
 *   32     seam  the app closes into its icon (iOS home gesture, a shape match cut).
 *   34-42  End: Ferro, tagline, "Free on the App Store". Holds 2.5s.
 * Captions change by cut-the-curve with each scene; they sit on a cobalt band the screen slides under.
 */
const F = {
  ground: "#2B4BFF",
  bg: "#0B0D12",
  surface: "#151922",
  surface2: "#1D2230",
  line: "#262C3A",
  text: "#F2F4F8",
  muted: "#8B93A7",
  lime: "#D7FF3A",
  limeDim: "rgba(215,255,58,0.16)",
};
const BEAT = 14;
const b = (n: number) => Math.round(n * BEAT);
export const FERRO_FRAMES = b(42);
export const FERRO_W = 886;
export const FERRO_H = 1920;

const DISPLAY: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: -0.025 };
const SANS: FontSpec = { family: FONT.sans, weight: 500 };
const MONO: FontSpec = { family: FONT.mono, weight: 500, letterSpacingEm: 0.08 };

/** The phone screen, in frame coordinates. Taller than the frame so zooms never show its bottom edge. */
const SCR = { x: 73, y: 360, w: 740, h: 1700, r: 88 };
const BAND = 330;
const PAD = 44;

// ─────────────────────────────────────────────── timeline (frames)

const TAP_START = 56;
const PUSH = 70;
const TAP_LOG = 119;
const SHEET_UP = 126;
const DRAG_PRESS = 152;
const DRAG_FROM = 156;
const DRAG_DUR = 30;
const RELEASE = 189;
const TAP_SAVE = 209;
const SHEET_DOWN = 210;
const ADJUST = 221; // the roll starts 3 frames before the hit on b(16) = 224
const TAP_HIST = 314;
const IRIS = 318;
const CHART = 336;
const CLOSE = b(32);

// ─────────────────────────────────────────────── helpers

type Key = { t: number; x: number; y: number };
function pathAt(t: number, keys: Key[]) {
  if (t <= keys[0].t) return { x: keys[0].x, y: keys[0].y };
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i].t) {
      const p = EASE.travel((t - keys[i - 1].t) / (keys[i].t - keys[i - 1].t));
      return { x: keys[i - 1].x + (keys[i].x - keys[i - 1].x) * p, y: keys[i - 1].y + (keys[i].y - keys[i - 1].y) * p };
    }
  }
  const z = keys[keys.length - 1];
  return { x: z.x, y: z.y };
}
const press = (t: number, at: number) => ramp(t, at - 4, 4, EASE.arrive) * (1 - ramp(t, at + 3, 5, EASE.arrive));
const vis = (t: number, a: number, z: number) => ramp(t, a, 6, EASE.linear) * (1 - ramp(t, z - 6, 6, EASE.linear));

// RPE slider geometry (screen coordinates once the sheet has settled at SHEET_TOP).
const SHEET_TOP = 840;
const TRACK_Y = 360;
const TRACK_X0 = 80;
const TRACK_W = 580;
const sliderX = (v: number) => TRACK_X0 + ((v - 6) / 4) * TRACK_W;
const rpe = (t: number) => 7 + 2.5 * ramp(t, DRAG_FROM, DRAG_DUR, EASE.travel);
const RPE_WORD = (v: number) => (v >= 10 ? "Max effort" : v >= 9 ? "Very hard" : v >= 8 ? "Hard" : v >= 7 ? "Moderate" : "Easy");

/** One touch indicator for the whole film; the drag segment follows the slider value exactly. */
function touchAt(t: number) {
  const dragY = SHEET_TOP + TRACK_Y + 6;
  if (t < 90) {
    const p = pathAt(t, [{ t: 34, x: 600, y: 1330 }, { t: 52, x: 370, y: 1050 }]);
    return { ...p, o: vis(t, 34, 68), press: press(t, TAP_START) };
  }
  if (t < 135) {
    const p = pathAt(t, [{ t: 100, x: 540, y: 1560 }, { t: 115, x: 370, y: 1390 }]);
    return { ...p, o: vis(t, 100, 131), press: press(t, TAP_LOG) };
  }
  if (t < 230) {
    let p: { x: number; y: number };
    if (t < DRAG_PRESS) p = pathAt(t, [{ t: 140, x: 320, y: 1420 }, { t: DRAG_PRESS - 2, x: sliderX(7), y: dragY }]);
    else if (t < RELEASE + 3) p = { x: sliderX(rpe(t)), y: dragY };
    else p = pathAt(t, [{ t: RELEASE + 3, x: sliderX(9.5), y: dragY }, { t: TAP_SAVE - 4, x: 370, y: SHEET_TOP + 620 }]);
    const held = ramp(t, DRAG_PRESS - 3, 3, EASE.arrive) * (1 - ramp(t, RELEASE - 3, 3, EASE.arrive));
    return { ...p, o: vis(t, 140, 220), press: Math.max(held, press(t, TAP_SAVE)) };
  }
  const p = pathAt(t, [{ t: 298, x: 560, y: 470 }, { t: TAP_HIST - 4, x: 672, y: 132 }]);
  return { ...p, o: vis(t, 298, 326), press: press(t, TAP_HIST) };
}

/** Camera target: centre a screen point at scale s, clamped so the zoomed screen always fills the stage. */
function focus(sx: number, sy: number, s: number) {
  const cy = FERRO_H / 2;
  const py = SCR.y + sy;
  const yMax = cy + (SCR.y + SCR.h - cy) * s - FERRO_H; // screen bottom stays below the frame
  const yMin = cy + (SCR.y - cy) * s - BAND; // screen top stays under the caption band
  return { x: 0, y: Math.min(yMax, Math.max(yMin, (py - cy) * s)), scale: s };
}

// ─────────────────────────────────────────────── small UI parts

const StatusBar: React.FC = () => (
  <div style={{ position: "absolute", left: 0, top: 0, width: SCR.w, height: 96 }}>
    <div style={{ position: "absolute", left: 70, top: 34, fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, color: F.text }}>9:41</div>
    <svg width={150} height={30} viewBox="0 0 150 30" style={{ position: "absolute", right: 56, top: 38 }}>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={i * 11} y={18 - i * 5} width={7} height={8 + i * 5} rx={2} fill={F.text} />
      ))}
      <path d="M62 12a18 18 0 0 1 24 0M66 17a11 11 0 0 1 16 0" stroke={F.text} strokeWidth={3.4} fill="none" strokeLinecap="round" />
      <circle cx={74} cy={22} r={3} fill={F.text} />
      <rect x={100} y={6} width={40} height={20} rx={6} stroke={F.text} strokeOpacity={0.5} strokeWidth={2} fill="none" />
      <rect x={103} y={9} width={30} height={14} rx={3} fill={F.text} />
    </svg>
  </div>
);

const Touch: React.FC<{ x: number; y: number; o: number; p: number }> = ({ x, y, o, p }) =>
  o <= 0 ? null : (
    <>
      <div style={{ position: "absolute", left: x - 34, top: y - 34, width: 68, height: 68, borderRadius: 34, background: "rgba(255,255,255,0.32)", border: "2px solid rgba(255,255,255,0.85)", opacity: o, transform: `scale(${1 - 0.16 * p})`, boxShadow: "0 6px 18px rgba(0,0,0,0.35)" }} />
      {p > 0.02 ? (
        <div style={{ position: "absolute", left: x - 34, top: y - 34, width: 68, height: 68, borderRadius: 34, border: "2px solid rgba(255,255,255,0.6)", opacity: o * p * 0.8, transform: `scale(${1 + 0.5 * p})` }} />
      ) : null}
    </>
  );

const Button: React.FC<{ top: number; label: string; p?: number }> = ({ top, label, p = 0 }) => (
  <div style={{ position: "absolute", left: PAD, top, width: SCR.w - 2 * PAD, height: 120, borderRadius: 60, background: F.lime, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 - 0.03 * p})`, filter: `brightness(${1 - 0.12 * p})` }}>
    <span style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 36, color: F.bg }}>{label}</span>
  </div>
);

/** The app icon: a barbell folded into an F. */
export const FerroIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 240 240" style={{ display: "block" }}>
    <rect width={240} height={240} rx={54} fill={F.bg} />
    <rect x={70} y={52} width={28} height={136} rx={14} fill={F.lime} />
    <rect x={70} y={52} width={110} height={28} rx={14} fill={F.lime} />
    <rect x={70} y={108} width={78} height={28} rx={14} fill={F.lime} />
    <rect x={164} y={40} width={16} height={52} rx={8} fill={F.lime} />
  </svg>
);

// ─────────────────────────────────────────────── screens

const TodayScreen: React.FC<{ t: number }> = ({ t }) => {
  const rows = [
    ["Bench press", "4 × 8 · 60 kg"],
    ["Overhead press", "3 × 10 · 35 kg"],
    ["Dips", "3 × 12 · BW"],
  ];
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const ring = ramp(t, -6, 30, EASE.arrive);
  return (
    <div style={{ position: "absolute", inset: 0, background: F.bg }}>
      <StatusBar />
      <div style={{ position: "absolute", left: PAD, top: 128, fontFamily: FONT.mono, fontWeight: 500, fontSize: 24, letterSpacing: "0.08em", color: F.muted }}>TUESDAY, MARCH 4</div>
      <div style={{ position: "absolute", left: PAD, top: 160, fontFamily: FONT.display, fontWeight: 700, fontSize: 76, letterSpacing: "-0.025em", color: F.text, lineHeight: 1.1 }}>Today</div>
      <div style={{ position: "absolute", right: PAD, top: 164, width: 72, height: 72, borderRadius: 36, background: F.surface2, color: F.text, fontFamily: FONT.sans, fontWeight: 600, fontSize: 28, display: "flex", alignItems: "center", justifyContent: "center" }}>JL</div>
      {days.map((d, i) => {
        const x = PAD + i * 94;
        const done = i === 0;
        const today = i === 1;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: 290, width: 76, textAlign: "center" }}>
            <div style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 24, color: today ? F.text : F.muted }}>{d}</div>
            <svg width={68} height={68} viewBox="0 0 68 68" style={{ marginTop: 12 }}>
              <circle cx={34} cy={34} r={30} fill={done ? F.limeDim : F.surface} stroke={today ? F.line : "none"} strokeWidth={3} />
              {today ? <circle cx={34} cy={34} r={30} fill="none" stroke={F.lime} strokeWidth={4} strokeDasharray={`${188.5 * ring} 189`} transform="rotate(-90 34 34)" strokeLinecap="round" /> : null}
              {done ? <path d="M22 35l8 8 16-17" stroke={F.lime} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
              {!done && !today ? <text x={34} y={43} textAnchor="middle" fontFamily={FONT.sans} fontWeight={500} fontSize={24} fill={F.muted}>{3 + i}</text> : null}
              {today ? <text x={34} y={43} textAnchor="middle" fontFamily={FONT.sans} fontWeight={600} fontSize={24} fill={F.text}>4</text> : null}
            </svg>
          </div>
        );
      })}
      <div style={{ position: "absolute", left: PAD, top: 440, width: SCR.w - 2 * PAD, height: 510, borderRadius: 40, background: F.surface }}>
        <div style={{ position: "absolute", left: 40, top: 40, fontFamily: FONT.mono, fontWeight: 500, fontSize: 22, letterSpacing: "0.1em", color: F.lime }}>PUSH DAY · WEEK 6</div>
        <div style={{ position: "absolute", left: 40, top: 80, fontFamily: FONT.display, fontWeight: 700, fontSize: 54, letterSpacing: "-0.025em", color: F.text, lineHeight: 1.15 }}>Upper body push</div>
        <div style={{ position: "absolute", left: 40, top: 156, fontFamily: FONT.sans, fontWeight: 500, fontSize: 28, color: F.muted }}>5 exercises · 45 min</div>
        {rows.map(([n, d], i) => (
          <div key={n} style={{ position: "absolute", left: 40, right: 40, top: 230 + i * 78, height: 78, borderTop: `2px solid ${F.line}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 30, color: F.text }}>{n}</span>
            <span style={{ fontFamily: FONT.mono, fontWeight: 500, fontSize: 25, color: F.muted }}>{d}</span>
          </div>
        ))}
        <div style={{ position: "absolute", left: 40, top: 236 + 3 * 78 + 6, fontFamily: FONT.sans, fontWeight: 500, fontSize: 26, color: F.muted }}>+ 2 more</div>
      </div>
      <Button top={990} label="Start workout" p={press(t, TAP_START)} />
      <div style={{ position: "absolute", left: PAD, top: 1150, width: SCR.w - 2 * PAD, height: 190, borderRadius: 40, background: F.surface }}>
        <div style={{ position: "absolute", left: 40, top: 36, fontFamily: FONT.sans, fontWeight: 500, fontSize: 26, color: F.muted }}>Recovery</div>
        <div style={{ position: "absolute", left: 40, top: 74, fontFamily: FONT.display, fontWeight: 700, fontSize: 40, color: F.text }}>Ready to train</div>
        <div style={{ position: "absolute", right: 40, top: 70, fontFamily: FONT.display, fontWeight: 700, fontSize: 48, color: F.lime }}>82%</div>
        <div style={{ position: "absolute", left: 40, right: 40, top: 146, height: 10, borderRadius: 5, background: F.surface2 }}>
          <div style={{ width: "82%", height: "100%", borderRadius: 5, background: F.lime }} />
        </div>
      </div>
      <TabBar />
    </div>
  );
};

const TabBar: React.FC = () => {
  const tabs = ["Today", "Plan", "Progress", "Profile"];
  const icon = (i: number, c: string) => {
    if (i === 0) return <><rect x={4} y={6} width={36} height={32} rx={8} stroke={c} strokeWidth={3.4} fill="none" /><path d="M4 16h36M14 2v8M30 2v8" stroke={c} strokeWidth={3.4} strokeLinecap="round" /></>;
    if (i === 1) return <path d="M6 10h32M6 22h32M6 34h20" stroke={c} strokeWidth={3.6} strokeLinecap="round" />;
    if (i === 2) return <path d="M5 36l11-13 9 7 14-20" stroke={c} strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
    return <><circle cx={22} cy={14} r={9} stroke={c} strokeWidth={3.4} fill="none" /><path d="M6 40c2-9 9-13 16-13s14 4 16 13" stroke={c} strokeWidth={3.4} fill="none" strokeLinecap="round" /></>;
  };
  return (
    <div style={{ position: "absolute", left: 0, top: 1410, width: SCR.w, height: 160, borderTop: `2px solid ${F.line}`, background: F.bg }}>
      {tabs.map((n, i) => {
        const c = i === 0 ? F.lime : F.muted;
        return (
          <div key={n} style={{ position: "absolute", left: (i + 0.5) * (SCR.w / 4) - 80, width: 160, top: 22, textAlign: "center" }}>
            <svg width={44} height={44} viewBox="0 0 44 44">{icon(i, c)}</svg>
            <div style={{ fontFamily: FONT.sans, fontWeight: 500, fontSize: 21, color: c, marginTop: 6 }}>{n}</div>
          </div>
        );
      })}
    </div>
  );
};

const WEIGHTS = ["60", "57.5"];
const NUM: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: -0.03 };

const LoggerScreen: React.FC<{ t: number }> = ({ t }) => {
  const saved = t >= SHEET_DOWN + 4;
  const roll = slotRoll(t, [ADJUST], 12);
  const numSize = 176;
  const slotW = Math.max(...WEIGHTS.map((w) => measureLine(w, NUM, numSize)));
  // The slot is pre-sized so nothing reflows, but the unit tracks the ink of the value on show.
  const [w0, w1] = WEIGHTS.map((w) => measureLine(w, NUM, numSize));
  const inkW = w0 + (w1 - w0) * Math.min(1, Math.max(0, roll));
  const chip = t >= ADJUST + 5 ? Easing.out(Easing.back(1.8))(Math.min(1, (t - ADJUST - 5) / 9)) : 0;
  const note = inkUp(t, ADJUST + 17, 6);
  const noteOn = t >= ADJUST + 14;
  const secs = 768 + Math.floor(t / 30);
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const sets = [
    { n: 1, w: "60", done: "RPE 8" },
    { n: 2, w: "60", done: saved ? "RPE 9.5" : null },
    { n: 3, w: t >= ADJUST + 9 ? "57.5" : "60", done: null },
    { n: 4, w: t >= ADJUST + 12 ? "57.5" : "60", done: null },
  ];
  const active = saved ? 3 : 2;
  const ink = (on: number) => `rgba(242,244,248,${0.35 + 0.65 * on})`;
  return (
    <div style={{ position: "absolute", inset: 0, background: F.bg }}>
      <StatusBar />
      <div style={{ position: "absolute", left: PAD - 6, top: 112, fontFamily: FONT.sans, fontWeight: 500, fontSize: 30, color: F.muted }}>‹ Upper body push</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 112, textAlign: "center", paddingLeft: 170, fontFamily: FONT.mono, fontWeight: 500, fontSize: 28, color: F.lime }}>{clock}</div>
      <div style={{ position: "absolute", right: PAD - 10, top: 98, width: 68, height: 68, borderRadius: 34, background: F.surface, transform: `scale(${1 - 0.08 * press(t, TAP_HIST)})` }}>
        <svg width={68} height={68} viewBox="0 0 68 68">
          <path d="M20 46l9-11 7 6 12-16" stroke={F.text} strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div style={{ position: "absolute", left: PAD, top: 186, fontFamily: FONT.display, fontWeight: 700, fontSize: 64, letterSpacing: "-0.025em", color: F.text, lineHeight: 1.1 }}>Bench press</div>
      <div style={{ position: "absolute", left: PAD, top: 268, fontFamily: FONT.sans, fontWeight: 500, fontSize: 28, color: F.muted }}>{saved ? "Set 3 of 4" : "Set 2 of 4"} · Target 8 reps</div>
      <div style={{ position: "absolute", left: PAD, top: 340, width: SCR.w - 2 * PAD, height: 380, borderRadius: 40, background: F.surface }}>
        <div style={{ position: "absolute", left: 40, top: 40, fontFamily: FONT.mono, fontWeight: 500, fontSize: 22, letterSpacing: "0.1em", color: F.muted }}>WEIGHT</div>
        {chip > 0 ? (
          <div style={{ position: "absolute", right: 36, top: 28, height: 52, padding: "0 22px", borderRadius: 26, background: F.lime, display: "flex", alignItems: "center", transform: `scale(${0.6 + 0.4 * chip})`, transformOrigin: "100% 50%" }}>
            <span style={{ fontFamily: FONT.mono, fontWeight: 600, fontSize: 23, letterSpacing: "0.04em", color: F.bg }}>−2.5 KG · ADJUSTED</span>
          </div>
        ) : null}
        <div style={{ position: "absolute", left: 36, top: 88, width: slotW + 8, height: numSize * 1.1, overflow: "hidden" }}>
          {WEIGHTS.map((w, i) => {
            const d = i - roll;
            return (
              <div key={w} style={{ position: "absolute", left: 0, top: d * numSize * 1.1, fontFamily: NUM.family, fontWeight: 700, fontSize: numSize, letterSpacing: "-0.03em", lineHeight: 1.1, color: i === 1 && roll > 0.5 ? F.lime : F.text, opacity: 1 - Math.min(1, Math.abs(d)) * 0.7, filter: `blur(${Math.min(8, Math.abs(d) * 10) * (Math.abs(d) > 0.02 ? 1 : 0)}px)` }}>{w}</div>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 36 + inkW + 18, top: 88 + numSize * 0.62, fontFamily: FONT.display, fontWeight: 600, fontSize: 56, color: F.muted }}>kg</div>
        <div style={{ position: "absolute", left: 40, top: 300, fontFamily: FONT.sans, fontWeight: 500, fontSize: 34, color: F.text }}>× 8 reps</div>
      </div>
      {sets.map((s, i) => {
        const on = s.n === active;
        return (
          <div key={s.n} style={{ position: "absolute", left: PAD, top: 752 + i * 92, width: SCR.w - 2 * PAD, height: 80, borderRadius: 24, background: on ? F.surface2 : "transparent", border: `2px solid ${on ? F.lime : "transparent"}`, display: "flex", alignItems: "center", boxSizing: "border-box", padding: "0 24px" }}>
            <div style={{ width: 44, height: 44, borderRadius: 22, background: s.done ? F.lime : F.surface2, color: s.done ? F.bg : F.muted, fontFamily: FONT.sans, fontWeight: 600, fontSize: 22, display: "flex", alignItems: "center", justifyContent: "center" }}>{s.done ? "✓" : s.n}</div>
            <div style={{ marginLeft: 22, fontFamily: FONT.mono, fontWeight: 500, fontSize: 27, color: ink(s.n === 3 && t >= ADJUST + 9 ? inkUp(t, ADJUST + 9, 5) : 1) }}>{s.w} kg × 8</div>
            <div style={{ marginLeft: "auto", fontFamily: FONT.mono, fontWeight: 500, fontSize: 24, color: F.muted }}>{s.done ?? ""}</div>
          </div>
        );
      })}
      {noteOn ? (
        <div style={{ position: "absolute", left: PAD, top: 1130, width: SCR.w - 2 * PAD, height: 160, borderRadius: 32, background: F.limeDim, opacity: 0.4 + 0.6 * note }}>
          <svg width={40} height={40} viewBox="0 0 40 40" style={{ position: "absolute", left: 32, top: 36 }}>
            <path d="M22 3L8 23h11l-2 14 15-21H21l1-13z" fill={F.lime} />
          </svg>
          <div style={{ position: "absolute", left: 92, top: 32, fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, color: F.text }}>Set 2 felt like a 9.5.</div>
          <div style={{ position: "absolute", left: 92, top: 82, fontFamily: FONT.sans, fontWeight: 400, fontSize: 28, color: F.text, opacity: 0.75 }}>Lighter keeps all 8 reps clean.</div>
        </div>
      ) : null}
      <Button top={1330} label="Log set" p={press(t, TAP_LOG)} />
    </div>
  );
};

const RpeSheet: React.FC<{ t: number }> = ({ t }) => {
  const up = ramp(t, SHEET_UP, 14, EASE.drawer);
  const down = ramp(t, SHEET_DOWN, 12, EASE.exit);
  const top = SHEET_TOP + (SCR.h - SHEET_TOP) * (1 - up + down);
  const v = rpe(t);
  const shown = Math.round(v * 2) / 2;
  const tx = sliderX(v);
  const grab = ramp(t, DRAG_PRESS - 3, 3, EASE.arrive) * (1 - ramp(t, RELEASE - 3, 3, EASE.arrive));
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: 0.55 * up * (1 - down) }} />
      <div style={{ position: "absolute", left: 0, top, width: SCR.w, height: SCR.h, borderRadius: "48px 48px 0 0", background: "#161A23", boxShadow: "0 -20px 60px rgba(0,0,0,0.4)" }}>
        <div style={{ position: "absolute", left: SCR.w / 2 - 40, top: 16, width: 80, height: 10, borderRadius: 5, background: F.line }} />
        <div style={{ position: "absolute", left: PAD, top: 62, fontFamily: FONT.display, fontWeight: 700, fontSize: 46, letterSpacing: "-0.02em", color: F.text }}>How did that set feel?</div>
        <div style={{ position: "absolute", left: PAD, top: 126, fontFamily: FONT.sans, fontWeight: 400, fontSize: 28, color: F.muted }}>Rate your effort (RPE)</div>
        <div style={{ position: "absolute", left: PAD, top: 186, display: "flex", alignItems: "baseline", gap: 24 }}>
          <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 112, letterSpacing: "-0.03em", color: F.lime, lineHeight: 1 }}>{shown % 1 ? shown.toFixed(1) : shown}</span>
          <span style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 38, color: F.text }}>{RPE_WORD(shown)}</span>
        </div>
        <div style={{ position: "absolute", left: TRACK_X0, top: TRACK_Y, width: TRACK_W, height: 12, borderRadius: 6, background: F.surface2 }}>
          <div style={{ width: tx - TRACK_X0, height: "100%", borderRadius: 6, background: F.lime }} />
        </div>
        {[6, 7, 8, 9, 10].map((n) => (
          <div key={n} style={{ position: "absolute", left: sliderX(n) - 30, width: 60, top: TRACK_Y + 40, textAlign: "center", fontFamily: FONT.mono, fontWeight: 500, fontSize: 24, color: shown >= n ? F.text : F.muted }}>{n}</div>
        ))}
        <div style={{ position: "absolute", left: tx - 30, top: TRACK_Y - 24, width: 60, height: 60, borderRadius: 30, background: "#fff", boxShadow: "0 6px 16px rgba(0,0,0,0.45)", transform: `scale(${1 + 0.12 * grab})` }} />
        <div style={{ position: "absolute", left: TRACK_X0, top: TRACK_Y + 90, fontFamily: FONT.sans, fontWeight: 500, fontSize: 24, color: F.muted }}>Easy</div>
        <div style={{ position: "absolute", right: SCR.w - TRACK_X0 - TRACK_W, top: TRACK_Y + 90, fontFamily: FONT.sans, fontWeight: 500, fontSize: 24, color: F.muted }}>Max effort</div>
        <Button top={560} label="Save" p={press(t, TAP_SAVE)} />
      </div>
    </>
  );
};

const LIFT = [72, 73.5, 75, 76, 78, 79.5, 82, 84];

const ProgressScreen: React.FC<{ t: number }> = ({ t }) => {
  const draw = ramp(t, CHART, 56, EASE.travel);
  const count = Math.round(12 * ramp(t, CHART, 56, EASE.travel));
  const dot = t >= CHART + 56 ? Easing.out(Easing.back(2))(Math.min(1, (t - CHART - 56) / 8)) : 0;
  const pulse = ramp(t, CHART + 56, 22, EASE.arrive);
  const tiles = inkUp(t, CHART + 64, 6);
  const cw = SCR.w - 2 * PAD;
  const px0 = 84;
  const px1 = cw - 48;
  const py0 = 90;
  const py1 = 400;
  const X = (i: number) => px0 + (i / (LIFT.length - 1)) * (px1 - px0);
  const Y = (v: number) => py1 - ((v - 70) / 16) * (py1 - py0);
  const d = LIFT.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ");
  const area = `${d} L${X(LIFT.length - 1)} ${py1} L${X(0)} ${py1} Z`;
  const ex = X(LIFT.length - 1);
  const ey = Y(84);
  return (
    <div style={{ position: "absolute", inset: 0, background: F.bg }}>
      <StatusBar />
      <div style={{ position: "absolute", left: PAD - 6, top: 112, fontFamily: FONT.sans, fontWeight: 500, fontSize: 30, color: F.muted }}>‹ Workout</div>
      <div style={{ position: "absolute", left: PAD, top: 170, fontFamily: FONT.display, fontWeight: 700, fontSize: 72, letterSpacing: "-0.025em", color: F.text, lineHeight: 1.1 }}>Progress</div>
      <div style={{ position: "absolute", right: PAD, top: 186, height: 60, padding: "0 26px", borderRadius: 30, background: F.surface, display: "flex", alignItems: "center", fontFamily: FONT.sans, fontWeight: 500, fontSize: 27, color: F.text }}>Bench press ▾</div>
      <div style={{ position: "absolute", left: PAD, top: 300, fontFamily: FONT.display, fontWeight: 700, fontSize: 150, letterSpacing: "-0.035em", color: F.lime, lineHeight: 1.05 }}>+{count} kg</div>
      <div style={{ position: "absolute", left: PAD, top: 470, fontFamily: FONT.sans, fontWeight: 500, fontSize: 30, color: F.muted }}>Estimated 1-rep max · 8 weeks</div>
      <div style={{ position: "absolute", left: PAD, top: 560, width: cw, height: 500, borderRadius: 40, background: F.surface }}>
        <svg width={cw} height={500} viewBox={`0 0 ${cw} 500`} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <linearGradient id="ferro-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={F.lime} stopOpacity={0.28} />
              <stop offset="1" stopColor={F.lime} stopOpacity={0} />
            </linearGradient>
            <clipPath id="ferro-reveal">
              <rect x={0} y={0} width={px0 + (px1 - px0) * draw + 2} height={500} />
            </clipPath>
          </defs>
          {[70, 75, 80, 85].map((v) => (
            <g key={v}>
              <line x1={px0} x2={px1} y1={Y(v)} y2={Y(v)} stroke={F.line} strokeWidth={2} />
              <text x={px0 - 18} y={Y(v) + 8} textAnchor="end" fontFamily={FONT.mono} fontWeight={500} fontSize={22} fill={F.muted}>{v}</text>
            </g>
          ))}
          {LIFT.map((_, i) => (
            <text key={i} x={X(i)} y={py1 + 50} textAnchor="middle" fontFamily={FONT.mono} fontWeight={500} fontSize={22} fill={F.muted}>W{i + 1}</text>
          ))}
          <g clipPath="url(#ferro-reveal)">
            <path d={area} fill="url(#ferro-area)" />
            <path d={d} fill="none" stroke={F.lime} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
          </g>
          {dot > 0 ? (
            <>
              <circle cx={ex} cy={ey} r={14 + 26 * pulse} fill="none" stroke={F.lime} strokeWidth={3} opacity={1 - pulse} />
              <circle cx={ex} cy={ey} r={14 * dot} fill={F.lime} stroke={F.surface} strokeWidth={5} />
            </>
          ) : null}
        </svg>
        {dot > 0 ? (
          <div style={{ position: "absolute", left: ex - 150, top: ey - 92, width: 132, height: 54, borderRadius: 27, background: F.lime, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${dot})`, transformOrigin: "100% 100%", fontFamily: FONT.mono, fontWeight: 600, fontSize: 24, color: F.bg }}>84 KG</div>
        ) : null}
      </div>
      {[["3", "new PRs this month"], ["24", "workouts logged"]].map(([n, l], i) => (
        <div key={l} style={{ position: "absolute", left: PAD + i * ((cw + 24) / 2), top: 1092, width: (cw - 24) / 2, height: 190, borderRadius: 36, background: F.surface }}>
          <div style={{ position: "absolute", left: 34, top: 30, fontFamily: FONT.display, fontWeight: 700, fontSize: 72, letterSpacing: "-0.03em", color: `rgba(242,244,248,${0.3 + 0.7 * tiles})` }}>{n}</div>
          <div style={{ position: "absolute", left: 34, top: 124, fontFamily: FONT.sans, fontWeight: 500, fontSize: 26, color: F.muted }}>{l}</div>
        </div>
      ))}
    </div>
  );
};

/** Everything inside the phone screen at time t (navigation, sheet, touch). */
const ScreenContent: React.FC<{ t: number; touch: boolean }> = ({ t, touch }) => {
  const push = ramp(t, PUSH, 14, EASE.drawer);
  const tc = touchAt(t);
  const irisR = 1900 * ramp(t, IRIS, 14, Easing.in(Easing.poly(2)));
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: F.bg }}>
      {push < 1 ? (
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${-0.3 * SCR.w * push}px)` }}>
          <TodayScreen t={t} />
          <div style={{ position: "absolute", inset: 0, background: "#000", opacity: 0.35 * push }} />
        </div>
      ) : null}
      {push > 0 && irisR < 1900 ? (
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${SCR.w * (1 - push)}px)`, boxShadow: push < 1 ? "-24px 0 48px rgba(0,0,0,0.5)" : undefined }}>
          <LoggerScreen t={t} />
          {t >= SHEET_UP && t < SHEET_DOWN + 14 ? <RpeSheet t={t} /> : null}
        </div>
      ) : null}
      {t >= IRIS ? (
        <div style={{ position: "absolute", inset: 0, clipPath: `circle(${irisR}px at 672px 132px)` }}>
          <ProgressScreen t={t} />
        </div>
      ) : null}
      {touch ? <Touch x={tc.x} y={tc.y} o={tc.o} p={tc.press} /> : null}
    </div>
  );
};

// ─────────────────────────────────────────────── captions and end card

const CAPTIONS: { at: number; lines: [string, string] }[] = [
  { at: -100, lines: ["Training that", "adapts to you."] },
  { at: SHEET_UP, lines: ["Tell it how", "the set felt."] },
  { at: b(16), lines: ["Your next set", "adjusts itself."] },
  { at: IRIS, lines: ["Watch your", "strength climb."] },
];

const Caption: React.FC<{ t: number }> = ({ t }) => {
  let idx = 0;
  CAPTIONS.forEach((c, i) => {
    if (t >= c.at) idx = i;
  });
  const next = CAPTIONS[idx + 1]?.at ?? CLOSE;
  const exitAt = next;
  const out = t >= exitAt - 10 ? cutTheCurve(t, exitAt, { dx: -160 }) : null;
  const inn = t < CAPTIONS[idx].at + 13 && idx > 0 ? cutTheCurve(t, CAPTIONS[idx].at, { dx: -160 }) : null;
  const m = out ?? inn;
  const lines = CAPTIONS[idx].lines;
  const placed = layoutStack(
    [
      { text: lines[0], font: DISPLAY, maxSize: 92, lineHeight: 1 },
      { text: lines[1], font: DISPLAY, maxSize: 92, lineHeight: 1, gap: GAP.line },
    ],
    { cy: BAND / 2 + 14, maxWidth: FERRO_W - 2 * 84 },
  );
  const size = Math.min(placed[0].size, placed[1].size);
  const again = layoutStack(
    [
      { text: lines[0], font: DISPLAY, maxSize: size, lineHeight: 1 },
      { text: lines[1], font: DISPLAY, maxSize: size, lineHeight: 1, gap: GAP.line },
    ],
    { cy: BAND / 2 + 14 },
  );
  if (t >= CLOSE) return null;
  return (
    <div style={{ position: "absolute", inset: 0, transform: m ? `translate(${m.x}px, ${m.y}px)` : undefined, opacity: m ? m.opacity : 1 }}>
      {lines.map((l, i) => (
        <div key={l} style={{ position: "absolute", left: 0, right: 0, top: again[i].top, textAlign: "center", fontFamily: DISPLAY.family, fontWeight: 700, fontSize: again[i].size, lineHeight: 1, letterSpacing: "-0.025em", color: "#fff" }}>{l}</div>
      ))}
    </div>
  );
};

function endLayout() {
  return layoutStack(
    [
      { block: { w: 240, h: 240 } },
      { text: "Ferro", font: DISPLAY, maxSize: 132, lineHeight: 1, gap: GAP.group },
      { text: "Strength training that adapts.", font: SANS, maxSize: 44, lineHeight: 1.1, gap: GAP.label },
      { block: { w: 500, h: 112 }, gap: GAP.group },
    ],
    { cy: 930, maxWidth: FERRO_W - 2 * 96 },
  );
}

// ─────────────────────────────────────────────── the film

export const FerroPreview: React.FC<{ muted?: boolean; still?: boolean }> = ({ muted = false, still = false }) => {
  const t = useTime();
  const end = endLayout();
  const icon = end[0];

  // camera: establish, push into the sheet for the drag, push onto the weight for the hit, settle
  const cam = still
    ? { x: 0, y: 0, scale: 1, rotate: 0 }
    : camera(t, [
        { t: 0, scale: 1 },
        { t: SHEET_UP + 4, scale: 1 },
        { t: DRAG_PRESS - 2, ...focus(370, SHEET_TOP + 400, 1.3), ease: EASE.arrive },
        { t: RELEASE + 6, ...focus(370, SHEET_TOP + 400, 1.3) },
        { t: SHEET_DOWN + 10, scale: 1 },
        { t: ADJUST, scale: 1 },
        { t: ADJUST + 16, ...focus(370, 600, 1.22), ease: EASE.arrive },
        { t: 284, ...focus(370, 600, 1.22) },
        { t: 300, scale: 1, ease: EASE.arrive },
      ]);

  // close: the screen shrinks into its icon on the arrive curve, corners round up, content gives way to the icon
  const c = ramp(t, CLOSE, 26, EASE.arrive);
  const iconTop = icon.inkTop;
  const rect = {
    x: SCR.x + (FERRO_W / 2 - 120 - SCR.x) * c,
    y: SCR.y + (iconTop - SCR.y) * c,
    w: SCR.w + (240 - SCR.w) * c,
    h: SCR.h + (240 - SCR.h) * c,
    r: SCR.r + (54 - SCR.r) * c,
  };
  const k = Math.max(rect.w / SCR.w, rect.h / SCR.h);
  const iconO = ramp(t, CLOSE + 6, 12, EASE.linear);

  const wm = end[1];
  const tag = end[2];
  const cta = end[3];
  const ctaP = ramp(t, b(36.5), 10, EASE.arrive);
  return (
    <AbsoluteFill style={{ background: F.ground, overflow: "hidden" }}>
      <Cam cam={cam}>
        <div style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: rect.r, overflow: "hidden", background: F.bg, boxShadow: c < 1 ? `0 ${40 * (1 - c)}px ${120 * (1 - c) + 30}px rgba(8,14,60,${0.45})` : "0 24px 50px rgba(8,14,60,0.35)" }}>
          {iconO < 1 ? (
            <div style={{ position: "absolute", left: (rect.w - SCR.w * k) / 2, top: (rect.h - SCR.h * k) / 2 * (c > 0 ? 1 : 0), width: SCR.w, height: SCR.h, transform: `scale(${k})`, transformOrigin: "0 0" }}>
              <ScreenContent t={t} touch={!still} />
            </div>
          ) : null}
          {iconO > 0 ? (
            <div style={{ position: "absolute", inset: 0, opacity: iconO, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <FerroIcon size={Math.max(rect.w, rect.h)} />
            </div>
          ) : null}
        </div>
      </Cam>
      {t < CLOSE + 26 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: FERRO_W, height: BAND + 40, background: `linear-gradient(180deg, ${F.ground} 0%, ${F.ground} ${(BAND / (BAND + 40)) * 100}%, rgba(43,75,255,0) 100%)`, transform: `translateY(${-(BAND + 60) * ramp(t, CLOSE, 14, EASE.exit)}px)` }}>
          <Caption t={t} />
        </div>
      ) : null}
      {t >= CLOSE + 20 ? (
        <>
          <div style={{ position: "absolute", left: 0, right: 0, top: wm.top, textAlign: "center", fontFamily: DISPLAY.family, fontWeight: 700, fontSize: wm.size, lineHeight: 1, letterSpacing: "-0.025em", color: "#fff" }}>
            {letters("Ferro").map((ch, i) => {
              const bi = blurIn(t, CLOSE + 26 + i * 1.5, 6, 10);
              return (
                <span key={i} style={{ display: "inline-block", opacity: t >= CLOSE + 26 + i * 1.5 ? 0.3 + 0.7 * bi.opacity : 0, filter: bi.filter }}>{ch}</span>
              );
            })}
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: tag.top, textAlign: "center", fontFamily: SANS.family, fontWeight: 500, fontSize: tag.size, lineHeight: 1.1, color: `rgba(255,255,255,${0.25 + 0.65 * inkUp(t, CLOSE + 40, 6)})` }}>Strength training that adapts.</div>
          {t >= b(36.5) ? (
            <div style={{ position: "absolute", left: FERRO_W / 2 - 250, top: cta.inkTop, width: 500, height: 112, borderRadius: 56, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${0.94 + 0.06 * ctaP})` }}>
              <span style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 36, color: F.ground }}>Free on the App Store</span>
            </div>
          ) : null}
          <div style={{ position: "absolute", left: 0, right: 0, top: 1736, textAlign: "center", fontFamily: MONO.family, fontWeight: 500, fontSize: 28, letterSpacing: "0.12em", color: `rgba(255,255,255,${0.2 + 0.55 * inkUp(t, b(37.5), 6)})` }}>IPHONE · APPLE WATCH</div>
        </>
      ) : null}
      {muted ? null : <Audio src={staticFile("showcase/ferro/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};

/** App Store screenshot (1290x2796): a settled frame of the preview, scaled up, no touch or camera. */
export const FERRO_SHOTS = [195, 290, 440];
export const FerroShot: React.FC<{ index: number }> = ({ index }) => (
  <AbsoluteFill style={{ background: F.ground }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: FERRO_W, height: FERRO_H, transform: `scale(${1290 / FERRO_W})`, transformOrigin: "0 0" }}>
      <TimeAt t={FERRO_SHOTS[index]}>
        <FerroPreview muted still />
      </TimeAt>
    </div>
  </AbsoluteFill>
);
