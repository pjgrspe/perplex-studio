import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, Img, OffthreadVideo, Sequence, staticFile } from "@perplex/frames";
import { blurIn, crashZoom, cutTheCurve, EASE, inkUp, rackFocus, ramp, shake, SpeedBlur, useTime, waterfall, zoomThrough } from "../studio/motion";
import { Stage3D } from "../studio/Stage3D";
import { FerroPreview } from "./Ferro";
import { HaldenFilm } from "./Halden";
import { HaloReel } from "./HaloRadio";
import { LindenReel } from "./Linden";
import { NinthRoomTeaser } from "./NinthRoom";
import { SandlarkReel } from "./Sandlark";
import { VeyraHero } from "./Veyra";
import { VoltReel } from "./Volt";

/**
 * PERPLEX Studio, the Product Hunt hero film (16:9, 1920 x 1080, 30 fps, 48 s, narrated by boss2).
 * Idea: one real run, start to finish. Five lines go into an AI agent; it asks what only the owner knows,
 * shows the real thing to choose from, builds and scores it, catches its own mistakes, and hands back a
 * finished Reel 26 minutes later. Then the range, then the studio.
 * Everything about the run is real: the brief, the questions and answers, every clock time and every fix
 * come from the run #2 session log (five-lines-run-2); the harbour is run #2's own 3D set; the Reel is its output.
 * The picker is today's picker with Wrenwater's previews (run #2 used the older one), so it carries no run #2 label.
 *
 * Grid: 150 BPM trap, one beat = 12 frames, one bar = 4 beats = 1.6 s. 30 bars = 120 beats = 1440 frames.
 * Every seam sits on a bar line; every section lasts 2, 4 or 6 bars.
 *
 *   bar beat
 *   0   0     HOOK, medium. Black. "Give your AI agent a design studio." A generic agent prompt types
 *             "/perplex-studio film"; the five-line brief pastes in under it; Enter at 6.5.
 *   2   8     seam CUT THE CURVE up: Enter sends the prompt up and the agent's answer rises under it.
 *             ASKS, closer: the agent's three real questions (look, music, evening route); the owner answers
 *             "Let me pick" (13), "Real samples" (17), "Keep it general" (20.5).
 *   6   24    seam ZOOM-THROUGH into "Let me pick": the picker grows out of it.
 *             PICKER, wide at scale 1 (title and cards fill the frame): "Pick a look for Wrenwater", three live previews. 28-30.5 the camera pushes onto
 *             Harbour Dusk as the cursor picks it (30); 33-37 it travels with the cursor to "Lock this look".
 *             32-40 the music builds; 39.5 the gap.
 *   10  40    DROP on the Lock click: CRASH ZOOM into the button.
 *             BUILD, split: the Reel's canvas on the left, the real elapsed clock on the right, 0:00 to 15:25.
 *             The Harbour Dusk look card lands on the drop (LOCKED at 3:24, beat 42); 43.5 run #2's harbour rises out of
 *             the water (clock 8:02); 50.5 the score draws in (13:18).
 *   14  56    seam ZOOM-THROUGH into the canvas. CRITIC, close: before and after of the fix at 17:32 (the headline
 *             upside down in the water); the other three fixes land one per beat (57, 58, 59); the clock lands on 26:37 at 62.5.
 *   15.875 63.5 the breath (half-beat gap)
 *   16  64    seam PULL: the finished Reel retracts into a phone. RESULT: "Five lines. Twenty-six minutes."
 *   20  80    DROP 2, seam WHIP left. RANGE, full frame: 8 gallery pieces, 3 beats each, whips at every seam
 *             (one goes up), each with "MADE BY THE AGENT" and what it is.
 *   26  104   HIT: the last piece collapses into a circle; 105 RACK FOCUS: the Earth.
 *             END CARD: PERPLEX Studio / The free design studio for your AI agent / perplextheworld.com and three
 *             proof chips. The Earth keeps turning; 112 the score's button rings out to 120.
 */
const B = 12;
const b = (beats: number) => Math.round(beats * B);
export const PERPLEX_PH_FRAMES = b(120);

const W = 1920;
const H = 1080;
const FAMILY = "Archivo, sans-serif";
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const PAPER = "#F5F4EF";
const INK = "#0B0B0B";
const VOLT = "#D4FF3A";
const CARD = "#141414";
const LINE = "rgba(245,244,239,0.14)";
const DIM = "rgba(245,244,239,0.6)";

const T = { hook: 0, ask: b(8), picker: b(24), lock: b(40), critic: b(56), result: b(64), range: b(80), end: b(104), earth: b(105), total: b(120) };

const Font: React.FC = () => {
  const [h] = useState(() => delayRender("Archivo"));
  useEffect(() => {
    Promise.all([document.fonts.load('700 40px "Archivo"'), document.fonts.load('500 40px "IBM Plex Mono"')]).finally(() => continueRender(h));
  }, [h]);
  return <style>{`@font-face { font-family: Archivo; src: url('${staticFile("showcase/earth/archivo.woff2")}') format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; }`}</style>;
};

const mono = (size: number, color = DIM, extra: React.CSSProperties = {}): React.CSSProperties => ({ fontFamily: MONO, fontWeight: 500, fontSize: size, letterSpacing: "0.1em", color, whiteSpace: "nowrap", ...extra });
const sans = (size: number, weight = 650, color = PAPER, extra: React.CSSProperties = {}): React.CSSProperties => ({ fontFamily: FAMILY, fontWeight: weight, fontSize: size, lineHeight: 1.08, letterSpacing: "-0.02em", color, whiteSpace: "nowrap", ...extra });
const abs = (left: number, top: number, extra: React.CSSProperties = {}): React.CSSProperties => ({ position: "absolute", left, top, ...extra });

const Check: React.FC<{ size: number; ring?: boolean }> = ({ size, ring }) => (
  <div style={{ width: size, height: size, borderRadius: size / 2, background: VOLT, display: "flex", alignItems: "center", justifyContent: "center", flex: "none", boxShadow: ring ? "0 0 0 6px rgba(212,255,58,0.18)" : undefined }}>
    <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></svg>
  </div>
);

// ─────────────────────────────────────────────── the real run (run #2 session log, elapsed from the brief at 07:39:03.8 UTC)

const BRIEF = [
  "Wrenwater is a small electric water taxi on Bristol's harbour.",
  "It runs every 20 minutes from 8am to 8pm, and a ride is £3.",
  "Riders are commuters and visitors who'd rather float than sit in traffic.",
  "I need a 15-second vertical Reel to launch our new evening route.",
  "No brand yet and no photos. Make it look great.",
];
const COMMAND = "/perplex-studio film";
// [elapsed seconds, what happened]: every time is read from the log
const STEPS: [number, string][] = [
  [24, "Asks three questions"],
  [204, "You lock the look: Harbour Dusk"],
  [482, "Builds the 3D harbour"],
  [798, "Writes the score with real instruments"],
  [810, "The score passes its check"],
  [925, "Looks at its first frames"],
];
const FIXES: [number, string][] = [
  [981, "Lamp rings"],
  [1052, "Void past the quay"],
  [1308, "Reversed pan"],
];
const TOTAL = 1597; // 26:37, the agent's last message
// the clock: picture time (beats) to run time (seconds). A time-lapse, so each step gets its moment on screen.
const CLOCK: [number, number][] = [
  [40, 0], [41, 24], [42, 204], [43.5, 482], [50.5, 798], [52, 810], [55.5, 925],
  [57, 981], [58, 1052], [59, 1308], [60, 1339], [62.5, TOTAL],
];
const runClock = (t: number) => {
  const beat = t / B;
  if (beat <= CLOCK[0][0]) return 0;
  for (let i = 1; i < CLOCK.length; i++) {
    const [b1, s1] = CLOCK[i];
    const [b0, s0] = CLOCK[i - 1];
    if (beat < b1) return s0 + ((s1 - s0) * (beat - b0)) / (b1 - b0);
  }
  return TOTAL;
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const atClock = (sec: number) => {
  for (let i = 1; i < CLOCK.length; i++) {
    const [b1, s1] = CLOCK[i];
    const [b0, s0] = CLOCK[i - 1];
    if (sec <= s1) return (b0 + ((sec - s0) / (s1 - s0)) * (b1 - b0)) * B;
  }
  return CLOCK[CLOCK.length - 1][0] * B;
};
// run #2's score, as loudness over its 15 s (RMS in 96 slices of public/films/wrenwater/soundtrack.wav)
const PEAKS = [0.553, 0.475, 0.221, 0.265, 0.546, 0.36, 0.204, 0.332, 0.525, 0.298, 0.177, 0.4, 0.529, 0.317, 0.19, 0.462, 0.582, 0.393, 0.222, 0.509, 0.514, 0.265, 0.164, 0.535, 0.416, 0.233, 0.215, 0.554, 0.435, 0.195, 0.634, 0.877, 0.512, 0.424, 0.447, 0.439, 0.347, 0.298, 0.45, 0.43, 0.461, 0.325, 0.471, 0.338, 0.384, 0.193, 0.974, 0.601, 0.527, 0.381, 0.529, 0.339, 0.397, 0.354, 0.466, 0.394, 0.355, 0.378, 0.42, 0.203, 0.07, 0.722, 0.697, 0.498, 0.433, 0.546, 0.426, 0.436, 0.243, 0.501, 0.331, 0.444, 0.308, 0.536, 0.306, 0.359, 0.463, 1, 0.889, 0.573, 0.348, 0.266, 0.199, 0.129, 0.094, 0.07, 0.059, 0.046, 0.035, 0.026, 0.019, 0.009, 0.005, 0.001, 0, 0];

// ─────────────────────────────────────────────── 0-8 the hook

const HookPrompt: React.FC<{ t: number; style: React.CSSProperties }> = ({ t, style }) => {
  const chars = Math.floor(COMMAND.length * ramp(t, 4, 18, EASE.linear));
  const typing = chars < COMMAND.length;
  const press = t < b(6.5) - 3 ? 0 : t < b(6.5) ? ramp(t, b(6.5) - 3, 3, EASE.arriveHard) : 1 - ramp(t, b(6.5), 5, EASE.arrive);
  const caretOn = typing || Math.floor(t / 15) % 2 === 0;
  const pasted = t >= b(2);
  return (
    <div style={{ position: "absolute", display: "flex", alignItems: "flex-end", gap: 40, padding: "38px 40px 38px 46px", background: CARD, border: `2px solid ${LINE}`, borderRadius: 34, boxShadow: "0 40px 100px rgba(0,0,0,0.55)", boxSizing: "border-box", ...style }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...mono(36, VOLT, { letterSpacing: "0.01em" }), lineHeight: 1.3 }}>
          {"> "}
          {COMMAND.slice(0, chars)}
          {!pasted ? <span style={{ display: "inline-block", width: 4, height: 38, marginLeft: 4, verticalAlign: "-0.15em", background: VOLT, opacity: caretOn ? 1 : 0 }} /> : null}
        </div>
        <div style={{ marginTop: 18 }}>
          {BRIEF.map((l, i) => (
            <div key={i} style={{ ...sans(34, 550, PAPER, { lineHeight: 1.36, letterSpacing: "-0.005em" }), opacity: 0.9 * inkUp(t, b(2) + i * 3, 4) }}>{l}</div>
          ))}
        </div>
      </div>
      <div style={{ width: 84, height: 84, flex: "none", borderRadius: 26, background: VOLT, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 - 0.14 * press})` }}>
        <svg width={42} height={42} viewBox="0 0 24 24"><path d="M19 5v7a3 3 0 0 1-3 3H6M10 10.5L5 15l5 4.5" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
    </div>
  );
};

const INSTALL = "npx skills add pjgrspe/perplex-studio";
/** The end card's prompt: the same box as the opening, typing the install line. */
const InstallPrompt: React.FC<{ t: number; style: React.CSSProperties }> = ({ t, style }) => {
  const from = T.end + 8;
  const chars = Math.floor(INSTALL.length * ramp(t, from, 26, EASE.linear));
  const typing = chars < INSTALL.length;
  const caretOn = typing || Math.floor(t / 15) % 2 === 0;
  return (
    <div style={{ position: "absolute", display: "flex", alignItems: "center", gap: 40, padding: "34px 40px 34px 46px", background: CARD, border: `2px solid ${LINE}`, borderRadius: 34, boxShadow: "0 40px 100px rgba(0,0,0,0.55)", boxSizing: "border-box", opacity: inkUp(t, T.end + 4, 6), ...style }}>
      <div style={{ flex: 1, minWidth: 0, ...mono(44, VOLT, { letterSpacing: "0.01em" }), lineHeight: 1.3, whiteSpace: "nowrap" }}>
        {"> "}
        <span style={{ color: PAPER }}>{INSTALL.slice(0, chars)}</span>
        <span style={{ display: "inline-block", width: 4, height: 46, marginLeft: 4, verticalAlign: "-0.15em", background: VOLT, opacity: caretOn ? 1 : 0 }} />
      </div>
      <div style={{ width: 84, height: 84, flex: "none", borderRadius: 26, background: VOLT, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width={42} height={42} viewBox="0 0 24 24"><path d="M19 5v7a3 3 0 0 1-3 3H6M10 10.5L5 15l5 4.5" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
    </div>
  );
};

const Hook: React.FC<{ t: number }> = ({ t }) => {
  const c = cutTheCurve(t, T.ask, { dx: 0, dy: -200, exitDur: 9 });
  return (
    <AbsoluteFill style={{ background: INK, transform: `translateY(${c.y.toFixed(1)}px)`, opacity: c.opacity }}>
      {/* the PERPLEX mark opens and closes the film */}
      <Img src={staticFile("showcase/ph-hero/logo.png")} style={{ ...abs(160, 84), height: 64 }} />
      <div style={abs(160, 164, { ...sans(96, 800, PAPER, { lineHeight: 0.98, letterSpacing: "-0.035em" }), whiteSpace: "pre" })}>{"Give your AI agent\na design studio."}</div>
      <HookPrompt t={t} style={{ left: 160, width: 1600, top: 430 }} />
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── 8-24 the agent asks

const Option: React.FC<{ label: string; on: boolean; size: number; focus?: number }> = ({ label, on, size, focus = 0 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.4, padding: `${size * 0.36}px ${size * 0.7}px ${size * 0.36}px ${size * 0.42}px`, borderRadius: size, background: on ? VOLT : "rgba(245,244,239,0.06)", border: `2px solid ${on ? VOLT : `rgba(212,255,58,${(0.15 + 0.85 * focus).toFixed(2)})`}`, color: on ? INK : PAPER }}>
    {on ? (
      <svg width={size * 0.8} height={size * 0.8} viewBox="0 0 24 24"><circle cx={12} cy={12} r={11} fill={INK} /><path d="M6.5 12.5l3.6 3.6L17.5 8.6" fill="none" stroke={VOLT} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
    ) : (
      <div style={{ width: size * 0.7, height: size * 0.7, borderRadius: size, border: `3px solid ${DIM}`, boxSizing: "border-box", margin: size * 0.05 }} />
    )}
    <span style={{ ...sans(size, 650, on ? INK : PAPER) }}>{label}</span>
  </div>
);

const Chip: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = DIM }) => (
  <span style={{ display: "inline-block", padding: "8px 16px", borderRadius: 10, border: `2px solid ${LINE}`, ...mono(28, color, { letterSpacing: "0.12em" }) }}>{children}</span>
);

const Asks: React.FC<{ t: number }> = ({ t }) => {
  const c = cutTheCurve(t, T.ask, { dx: 0, dy: -200 });
  const z = zoomThrough(t, T.picker, { exitDur: 7 });
  const focus = ramp(t, b(11.5), 6, EASE.arriveHard);
  const pick = t >= b(13);
  const row = (at: number) => ({ opacity: inkUp(t, at, 5), transform: `translateY(${((1 - ramp(t, at, 9, EASE.arriveHard)) * 36).toFixed(1)}px)` });
  const answer = (at: number) => ({ opacity: t >= at ? 1 : 0, transform: `scale(${t >= at ? 1 + 0.06 * (1 - ramp(t, at, 6, EASE.arriveHard)) : 1})` });
  // the zoom-through into "Let me pick" (the button that opened the picker)
  const pickAt = { x: 690, y: 526 };
  return (
    <AbsoluteFill style={{ background: INK, transform: `translateY(${c.side === "in" ? c.y.toFixed(1) : 0}px) scale(${z.side === "out" ? z.scale : 1})`, transformOrigin: `${pickAt.x}px ${pickAt.y}px`, filter: z.side === "out" && z.blur > 0.3 ? `blur(${z.blur.toFixed(1)}px)` : undefined, opacity: c.side === "in" ? c.opacity : 1 }}>
      {/* the brief, sent */}
      <div style={{ ...abs(160, 92), display: "flex", alignItems: "center", gap: 22, maxWidth: 1600 }}>
        <span style={mono(30, VOLT, { letterSpacing: "0.01em" })}>{`> ${COMMAND}`}</span>
        <span style={{ ...sans(30, 500, DIM), overflow: "hidden", textOverflow: "ellipsis" }}>{BRIEF[0]} {BRIEF[1]}</span>
      </div>
      <div style={{ ...abs(160, 160), width: 1600, height: 2, background: LINE }} />
      {/* the first question, large */}
      <div style={{ ...abs(160, 206), width: 1600, padding: "40px 48px 46px", boxSizing: "border-box", background: CARD, border: `2px solid ${LINE}`, borderRadius: 30 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Chip color={VOLT}>LOOK</Chip>
          <span style={mono(28, DIM)}>THE AGENT ASKS · 0:24</span>
        </div>
        <div style={{ ...sans(60, 700, PAPER, { lineHeight: 1.1, letterSpacing: "-0.025em", whiteSpace: "pre" }), marginTop: 26 }}>{"Wrenwater has no brand yet.\nPick the look yourself, or shall I decide?"}</div>
        <div style={{ display: "flex", gap: 24, marginTop: 34 }}>
          <Option label="You decide" on={false} size={40} />
          <Option label="Let me pick" on={pick} size={40} focus={focus} />
        </div>
      </div>
      {/* the other two, as rows */}
      {[
        { at: b(14.5), ans: b(17), tag: "MUSIC", q: "Real recorded music, or the built-in synth?", a: "Real samples" },
        { at: b(17.5), ans: b(20.5), tag: "EVENING", q: "Name the route's stops and hours, or keep it general?", a: "Keep it general" },
      ].map((r, i) => (
        <div key={r.tag} style={{ ...abs(160, 704 + i * 120), width: 1600, height: 96, display: "flex", alignItems: "center", gap: 26, padding: "0 30px 0 34px", boxSizing: "border-box", background: CARD, border: `2px solid ${LINE}`, borderRadius: 22, ...row(r.at) }}>
          <div style={{ width: 170, flex: "none" }}><Chip>{r.tag}</Chip></div>
          <span style={{ ...sans(38, 600, PAPER), flex: 1 }}>{r.q}</span>
          <div style={answer(r.ans)}><Option label={r.a} on size={32} /></div>
        </div>
      ))}
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── 24-40 the picker (today's picker, Wrenwater's previews)

const PAGE_H = 1240;
// laid out for 16:9: the title and the three cards fill the first frame at scale 1; the lock bar sits below the fold
const COL = { w: 383, h: 680, gap: 130, top: 212 };
const colX = (i: number) => (W - (3 * COL.w + 2 * COL.gap)) / 2 + i * (COL.w + COL.gap);
const LOOKS = [
  { name: "Harbour Dusk", src: "dusk" },
  { name: "Timetable", src: "timetable" },
  { name: "Bright Crossing", src: "crossing" },
];
const BAR_Y = 1100;
const LOCK = { x: 1358, y: BAR_Y, w: 306, h: 88 }; // right edge = the third card's right edge (1664)
const INPUT_W = 760;
const LOCK_C = { x: LOCK.x + LOCK.w / 2, y: LOCK.y + LOCK.h / 2 };
const CARD_C = { x: colX(0) + COL.w / 2, y: COL.top + COL.h * 0.45 };
// the camera over the page: [beat, centre x, centre y, scale]
const PCAM: [number, number, number, number][] = [
  [24, 960, 540, 1], [28, 960, 540, 1], [30.5, CARD_C.x + 120, COL.top + 330, 1.32], [33.5, CARD_C.x + 120, COL.top + 330, 1.32], [37.5, LOCK_C.x - 160, LOCK_C.y - 150, 1.5],
];
const pcam = (t: number) => {
  const beat = t / B;
  let k = PCAM[PCAM.length - 1];
  let cam = { x: k[1], y: k[2], s: k[3] };
  for (let i = 1; i < PCAM.length; i++) {
    const a = PCAM[i - 1];
    const z = PCAM[i];
    if (beat < z[0]) {
      const p = EASE.travel(Math.max(0, (beat - a[0]) / (z[0] - a[0])));
      cam = { x: a[1] + (z[1] - a[1]) * p, y: a[2] + (z[2] - a[2]) * p, s: Math.exp(Math.log(a[3]) + (Math.log(z[3]) - Math.log(a[3])) * p) };
      break;
    }
  }
  return cam;
};
// the cursor: one continuous path on the page
const CURSOR: [number, number, number][] = [[25.5, 1720, 1240], [29.5, CARD_C.x + 30, CARD_C.y + 40], [32.5, CARD_C.x + 30, CARD_C.y + 40], [38, LOCK_C.x + 40, LOCK_C.y + 12]];
const cursorAt = (t: number) => {
  const beat = t / B;
  if (beat <= CURSOR[0][0]) return { x: CURSOR[0][1], y: CURSOR[0][2] };
  for (let i = 1; i < CURSOR.length; i++) {
    const a = CURSOR[i - 1];
    const z = CURSOR[i];
    if (beat < z[0]) {
      const p = EASE.travel((beat - a[0]) / (z[0] - a[0]));
      return { x: a[1] + (z[1] - a[1]) * p, y: a[2] + (z[2] - a[2]) * p };
    }
  }
  const z = CURSOR[CURSOR.length - 1];
  return { x: z[1], y: z[2] };
};

const Preview: React.FC<{ src: string; w: number; h: number; at: (s: number) => number }> = ({ src, w, h, at }) => (
  <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${w / 1080})`, transformOrigin: "0 0" }}>
      <Stage3D src={`showcase/ph-hero/picker/${src}.html`} at={at} />
    </div>
    <div style={{ position: "absolute", width: w, height: h }} />
  </div>
);

const Picker: React.FC<{ t: number }> = ({ t }) => {
  const z = zoomThrough(t, T.picker, { enterDur: 16 });
  const cam = pcam(t);
  const crash = crashZoom(t, T.lock, 2.6);
  const chosen = t >= b(30);
  const click = (at: number) => (t >= at - 3 && t < at + 4 ? (t < at ? ramp(t, at - 3, 3, EASE.arriveHard) : 1 - ramp(t, at, 4, EASE.arrive)) : 0);
  const cur = cursorAt(t);
  const press = click(b(40));
  const sel = click(b(30));
  // screen position of the Lock button, for the crash zoom
  const lockScreen = { x: 960 + (LOCK_C.x - cam.x) * cam.s, y: 540 + (LOCK_C.y - cam.y) * cam.s };
  return (
    <AbsoluteFill style={{ background: "#0B0B0B", overflow: "hidden", transform: `scale(${(z.side === "in" ? z.scale : 1) * crash})`, transformOrigin: t > T.lock - 16 ? `${lockScreen.x}px ${lockScreen.y}px` : "50% 50%", filter: (z.side === "in" && z.blur > 0.3) || crash > 1.05 ? `blur(${(z.side === "in" ? z.blur : 0) + Math.max(0, crash - 1) * 3}px)` : undefined, opacity: z.side === "in" ? z.opacity : 1 }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: PAGE_H, transformOrigin: "0 0", transform: `translate(${(960 - cam.x * cam.s).toFixed(2)}px, ${(540 - cam.y * cam.s).toFixed(2)}px) scale(${cam.s.toFixed(4)})` }}>
        <div style={{ ...abs(110, 40), display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 16, height: 16, background: VOLT }} />
          <span style={sans(30, 700, "rgba(245,244,239,0.8)", { letterSpacing: "-0.01em" })}>PERPLEX Studio</span>
        </div>
        <div style={{ ...abs(0, 62), width: W, textAlign: "center", ...sans(76, 750, PAPER, { letterSpacing: "-0.035em" }) }}>Pick a look for Wrenwater</div>
        <div style={{ ...abs(0, 158), width: W, textAlign: "center", ...sans(32, 450, "rgba(245,244,239,0.72)", { letterSpacing: "-0.01em" }) }}>Each one is a first look at your piece in that style. Press play to hear its music.</div>
        {LOOKS.map((l, i) => {
          const on = chosen && i === 0;
          return (
            <div key={l.src} style={abs(colX(i), COL.top)}>
              <div style={{ position: "relative", width: COL.w, height: COL.h, borderRadius: 22, overflow: "hidden", background: "#111", boxShadow: on ? `0 0 0 6px ${VOLT}, 0 0 0 14px rgba(212,255,58,0.18)` : "0 0 0 2px rgba(245,244,239,0.1)", transform: on ? `scale(${1 - 0.025 * sel})` : undefined }}>
                <Preview src={l.src} w={COL.w} h={COL.h} at={(s) => s - T.picker / 30 + 3 + i * 1.7} />
                {on ? <div style={abs(COL.w - 70, 18)}><Check size={52} /></div> : null}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 20, width: COL.w }}>
                {on ? <Check size={40} /> : <div style={{ width: 40, height: 40, borderRadius: 20, border: `3px solid rgba(245,244,239,0.45)`, boxSizing: "border-box", flex: "none" }} />}
                <span style={{ ...sans(36, 700), flex: 1 }}>{l.name}</span>
                <div style={{ width: 70, height: 70, borderRadius: 35, border: "2px solid rgba(245,244,239,0.3)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                  <svg width={26} height={26} viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill={PAPER} /></svg>
                </div>
              </div>
            </div>
          );
        })}
        {/* the lock bar */}
        <div style={{ ...abs(colX(0), BAR_Y - 30), width: LOCK.x + LOCK.w - colX(0), height: 2, background: "rgba(245,244,239,0.1)" }} />
        <div style={{ ...abs(colX(0), BAR_Y), width: INPUT_W, height: LOCK.h, boxSizing: "border-box", borderRadius: 18, border: "2px solid rgba(245,244,239,0.16)", background: "#151515", display: "flex", alignItems: "center", padding: "0 30px" }}>
          <span style={sans(32, 450, "rgba(245,244,239,0.45)")}>Anything to change? (optional)</span>
        </div>
        <div style={{ ...abs(colX(0) + INPUT_W, BAR_Y), width: LOCK.x - colX(0) - INPUT_W, height: LOCK.h, display: "flex", alignItems: "center", justifyContent: "center", ...sans(30, 700), opacity: chosen ? 1 : 0 }}>Harbour Dusk</div>
        <div style={{ ...abs(LOCK.x, LOCK.y), width: LOCK.w, height: LOCK.h, borderRadius: 18, background: VOLT, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 - 0.08 * press})`, ...sans(34, 700, INK), opacity: chosen ? 1 : 0.35 }}>Lock this look</div>
        {/* the cursor */}
        <svg style={{ position: "absolute", left: cur.x, top: cur.y, overflow: "visible", transform: `scale(${1 - 0.12 * Math.max(sel, press)})`, transformOrigin: "0 0" }} width={40} height={52} viewBox="0 0 20 26">
          <path d="M1 1l0 20 5.2-4.6 3.4 7.6 3.6-1.6-3.4-7.4 7.2-.4z" fill={PAPER} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── 40-64 it builds, scores and checks (the real clock)

const PANEL = { x: 170, y: 108, w: 486, h: 864 };

const StepList: React.FC<{ t: number; rows: [number, string][]; top: number; gap?: number; fixed?: boolean }> = ({ t, rows, top, gap = 70, fixed }) => {
  const now = runClock(t);
  const shown = rows.filter(([s]) => now >= s);
  return (
    <>
      {rows.map(([s, text], i) => {
        if (now < s) return null;
        const at = atClock(s);
        const latest = shown[shown.length - 1][0] === s;
        return (
          <div key={i} style={{ ...abs(0, top + i * gap), display: "flex", alignItems: "baseline", gap: 28, opacity: inkUp(t, at, 4) * (latest ? 1 : 0.5), transform: `translateX(${((1 - ramp(t, at, 8, EASE.arriveHard)) * 30).toFixed(1)}px)` }}>
            <span style={{ ...mono(32, latest ? VOLT : DIM, { letterSpacing: "0.04em" }), width: 128, textAlign: "right", display: "inline-block" }}>{fmt(s)}</span>
            {fixed ? <span style={{ ...mono(26, VOLT, { letterSpacing: "0.12em" }) }}>FIXED</span> : null}
            <span style={sans(40, 600)}>{text}</span>
          </div>
        );
      })}
    </>
  );
};

const Clock: React.FC<{ t: number; size: number; style: React.CSSProperties }> = ({ t, size, style }) => {
  const s = runClock(t);
  const done = s >= TOTAL;
  return (
    <div style={style}>
      <div style={mono(28, DIM, { letterSpacing: "0.16em" })}>{done ? "DONE IN" : "ELAPSED"}</div>
      <div style={{ ...mono(size, done ? VOLT : PAPER, { letterSpacing: "-0.02em", fontWeight: 600 }), lineHeight: 1, marginTop: 10, fontVariantNumeric: "tabular-nums" }}>{fmt(s)}</div>
    </div>
  );
};

const Build: React.FC<{ t: number }> = ({ t }) => {
  const hit = shake(t, T.lock, 14, 1.8);
  const z = zoomThrough(t, T.critic, { exitDur: 7 });
  const buildAt = b(43.5);
  // the look just picked lands on the drop (no dead canvas); it reads LOCKED when the clock reaches 3:24
  const look = 1 - ramp(t, buildAt - 2, 8, EASE.linear);
  const land = ramp(t, T.lock, 9, EASE.arriveHard);
  const locked = runClock(t) >= 204;
  const scoreP = ramp(runClock(t), 798, 112, EASE.linear);
  const scoreOn = runClock(t) >= 798;
  return (
    <AbsoluteFill style={{ background: INK, transform: `translate(${hit.x.toFixed(1)}px, ${hit.y.toFixed(1)}px) scale(${z.side === "out" ? z.scale : 1})`, transformOrigin: `${PANEL.x + PANEL.w / 2}px ${PANEL.y + PANEL.h * 0.45}px`, filter: z.side === "out" && z.blur > 0.3 ? `blur(${z.blur.toFixed(1)}px)` : undefined }}>
      {/* the Reel's canvas: 1080 x 1920, 15 s */}
      <div style={{ ...abs(PANEL.x, PANEL.y), width: PANEL.w, height: PANEL.h, borderRadius: 22, overflow: "hidden", background: "#0F2233", boxShadow: `0 0 0 2px ${LINE}, 0 40px 100px rgba(0,0,0,0.5)` }}>
        {t >= buildAt - 6 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: 540, height: 960, transform: `scale(${PANEL.w / 540})`, transformOrigin: "0 0" }}>
            <Stage3D src="showcase/ph-hero/set/set.html" query="build=2.4&cam=1.1&n=6" at={(s) => Math.max(0, s - buildAt / 30)} />
          </div>
        ) : null}
        <div style={{ position: "absolute", inset: 0, background: "#0F2233", opacity: t >= buildAt - 6 ? 1 - ramp(t, buildAt - 2, 8, EASE.linear) : 1 }} />
        {/* the look, locked at 3:24 (run #2's own brand tokens) */}
        <div style={{ position: "absolute", left: 40, right: 40, top: 300, opacity: look, transform: `scale(${1.12 - 0.12 * land})`, transformOrigin: "50% 40%" }}>
          <div style={mono(28, "#F2A541", { letterSpacing: "0.16em" })}>{locked ? "LOOK LOCKED · 3:24" : "THE LOOK"}</div>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 64, fontWeight: 600, color: "#EFE7DA", marginTop: 14, lineHeight: 1 }}>Harbour Dusk</div>
          <div style={{ display: "flex", gap: 14, marginTop: 34 }}>
            {["#0F2233", "#16304A", "#EFE7DA", "#F2A541"].map((c) => <div key={c} style={{ width: 80, height: 80, borderRadius: 40, background: c, boxShadow: "0 0 0 2px rgba(239,231,218,0.35)" }} />)}
          </div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 36, textAlign: "center", ...mono(28, "rgba(239,231,218,0.6)"), opacity: 1 - ramp(t, buildAt - 2, 8, EASE.linear) }}>REEL · 1080 × 1920 · 15 S</div>
      </div>
      {/* the clock and the log */}
      <div style={abs(780, 0)}>
        <Clock t={t} size={168} style={abs(0, 100)} />
        <StepList t={t} rows={STEPS} top={360} gap={66} />
        {scoreOn ? (
          <div style={{ ...abs(0, 800), opacity: inkUp(t, atClock(798), 4) }}>
            <div style={mono(28, DIM, { letterSpacing: "0.14em" })}>THE SCORE · FELT PIANO, CELLO, STRINGS, VOICES</div>
            <svg width={960} height={112} style={{ display: "block", marginTop: 16 }}>
              {PEAKS.map((p, i) => {
                const x = i * 10;
                const on = i / PEAKS.length < scoreP;
                const h = Math.max(3, p * 104);
                return on ? <rect key={i} x={x} y={56 - h / 2} width={6} height={h} rx={3} fill={i / PEAKS.length < scoreP - 0.04 ? "rgba(245,244,239,0.75)" : VOLT} /> : null;
              })}
            </svg>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

const SHOT = { w: 740, h: 580, top: 212, crop: 750 }; // the girder (y 760-940) and its reflection in the water (y 1360-1580)
const Critic: React.FC<{ t: number }> = ({ t }) => {
  const zin = zoomThrough(t, T.critic, { enterDur: 15 });
  const zout = zoomThrough(t, T.result, { pull: true, exitDur: 6 });
  const s = SHOT.w / 1080;
  const local = (sec: number) => 1.0 + (sec - T.critic / 30) * 0.6;
  const panel = (mirror: boolean, x: number) => (
    <div style={{ ...abs(x, SHOT.top), width: SHOT.w, height: SHOT.h, borderRadius: 20, overflow: "hidden", background: "#0F2233", boxShadow: mirror ? `0 0 0 2px ${LINE}` : `0 0 0 4px ${VOLT}` }}>
      <div style={{ position: "absolute", left: 0, top: -SHOT.crop * s, width: 1080, height: 1920, transform: `scale(${s})`, transformOrigin: "0 0" }}>
        <Stage3D src="showcase/ph-hero/set/set.html" query={mirror ? "mirror=1&n=8" : "n=8"} at={local} />
      </div>
      <div style={{ ...abs(22, 160), padding: "8px 16px", borderRadius: 10, background: mirror ? PAPER : VOLT, ...mono(26, INK, { letterSpacing: "0.14em" }) }}>{mirror ? "BEFORE" : "AFTER · 17:32"}</div>
    </div>
  );
  const scale = (zin.side === "in" ? zin.scale : 1) * (zout.side === "out" ? zout.scale : 1);
  return (
    <AbsoluteFill style={{ background: INK, transform: `scale(${scale})`, filter: (zin.side === "in" && zin.blur > 0.3) || (zout.side === "out" && zout.blur > 0.3) ? `blur(${((zin.side === "in" ? zin.blur : 0) + (zout.side === "out" ? zout.blur : 0)).toFixed(1)}px)` : undefined, opacity: zin.side === "in" ? zin.opacity : 1 }}>
      <div style={abs(160, 96, mono(30, VOLT, { letterSpacing: "0.16em" }))}>IT CHECKS ITS OWN WORK</div>
      <div style={abs(160, 138, sans(48, 700))}>The headline showed upside down in the water.</div>
      <Clock t={t} size={72} style={{ position: "absolute", right: 160, top: 72, textAlign: "right" }} />
      {panel(true, 160)}
      {panel(false, 940)}
      <div style={{ ...abs(160, SHOT.top + SHOT.h + 16), ...mono(28, DIM, { letterSpacing: "0.16em" }), opacity: inkUp(t, atClock(981), 4) }}>ALSO CAUGHT AND FIXED</div>
      {/* one chip per beat (57, 58, 59), two or three words each, all held until the cut */}
      <div style={{ ...abs(160, SHOT.top + SHOT.h + 60), width: 1600, display: "flex", columnGap: 24 }}>
        {FIXES.map(([sec, text]) => {
          const at = atClock(sec);
          return (
            <div key={sec} style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 28px 14px 16px", borderRadius: 18, background: CARD, border: `2px solid ${LINE}`, opacity: t >= at ? 1 : 0, transform: `translateY(${((1 - ramp(t, at, 8, EASE.arriveHard)) * 24).toFixed(1)}px)` }}>
              <Check size={46} />
              <span style={mono(34, VOLT, { letterSpacing: "0.02em" })}>{fmt(sec)}</span>
              <span style={sans(42, 650)}>{text}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── 64-80 the result

const PHONE = { cx: 1330, h: 900 };
const Result: React.FC<{ t: number; style?: React.CSSProperties }> = ({ t, style }) => {
  const z = zoomThrough(t, T.result, { pull: true, enterDur: 16 });
  const sw = (PHONE.h * 9) / 16;
  const bez = 16;
  const fall = waterfall(t, b(64.5), ["anchor", "anchor"], { gap: 5 });
  return (
    <AbsoluteFill style={{ background: INK, ...style }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${z.side === "in" ? z.scale : 1})`, transformOrigin: `${PHONE.cx}px 540px`, filter: z.side === "in" && z.blur > 0.3 ? `blur(${z.blur.toFixed(1)}px)` : undefined }}>
        <div style={{ ...abs(PHONE.cx - sw / 2 - bez, 540 - PHONE.h / 2 - bez), width: sw + 2 * bez, height: PHONE.h + 2 * bez, borderRadius: 64, background: "#1c1c1c", boxShadow: "0 0 0 2px rgba(245,244,239,0.16), 0 50px 120px rgba(0,0,0,0.6)" }}>
          <div style={{ position: "absolute", left: bez, top: bez, width: sw, height: PHONE.h, borderRadius: 50, overflow: "hidden", background: "#0F2233" }}>
            {/* the Reel's two strongest real shots: the opening wide (traffic on the bridge, the boat gliding under it),
                then a cut on the bar to its stop sign. Its close-up at 4.8-9.6 s is skipped: its water reflection is the weakest work in the run */}
            <Sequence from={T.result - 8} durationInFrames={8 + b(4)} layout="none">
              <OffthreadVideo src={staticFile("showcase/ph-hero/media/Wrenwater.mp4")} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </Sequence>
            <Sequence from={T.result + b(4)} layout="none">
              <Sequence from={-Math.round(10.2 * 30)} layout="none">
                <OffthreadVideo src={staticFile("showcase/ph-hero/media/Wrenwater.mp4")} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </Sequence>
            </Sequence>
          </div>
        </div>
      </div>
      <div style={abs(160, 250, mono(30, VOLT, { letterSpacing: "0.16em" }))}>THE FINISHED REEL</div>
      {["Five lines.", "Twenty-six minutes."].map((l, i) => (
        <div key={l} style={{ ...abs(160, 312 + i * 150), ...sans(124, 800, i === 1 ? VOLT : PAPER, { letterSpacing: "-0.04em", lineHeight: 1 }), visibility: fall[i].visible ? "visible" : "hidden", transform: `translateY(${fall[i].y}px)` }}>
          {i === 1 ? <>Twenty-six<br />minutes.</> : l}
        </div>
      ))}
      <div style={{ ...abs(160, 790), ...sans(36, 550, DIM, { lineHeight: 1.35, whiteSpace: "pre" }), opacity: inkUp(t, b(69), 6) }}>{"A 15-second launch Reel for Wrenwater,\na water taxi. Made by the agent, start to finish."}</div>
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── 80-104 the range

type Piece = { key: string; el: React.ReactNode; from: number; w: number; h: number; bg: string; label: string; side: "left" | "right" | "full" };
const PIECES: Piece[] = [
  { key: "halo", el: <HaloReel muted clean />, from: 10.3, w: 1080, h: 1920, bg: "#1a0d24", label: "Launch film · radio", side: "right" },
  { key: "volt", el: <VoltReel muted />, from: 6.0, w: 1080, h: 1920, bg: "#0a0a0a", label: "Instagram Reel · run club", side: "left" },
  { key: "linden", el: <LindenReel muted />, from: 3.3, w: 1080, h: 1920, bg: "#3a2a22", label: "Property Reel · house sale", side: "right" },
  { key: "sandlark", el: <SandlarkReel muted />, from: 8.0, w: 1080, h: 1920, bg: "#1f5e9e", label: "Ticket ad · kite festival", side: "left" },
  { key: "ninth", el: <NinthRoomTeaser muted />, from: 6.0, w: 1080, h: 1920, bg: "#7a1d14", label: "Animated poster · gallery", side: "right" },
  { key: "ferro", el: <FerroPreview muted />, from: 8.0, w: 886, h: 1920, bg: "#16207a", label: "App Store preview · fitness", side: "left" },
  { key: "halden", el: <HaldenFilm muted />, from: 0.5, w: 1920, h: 1080, bg: "#1b1b1c", label: "3D product film · synth", side: "full" },
  { key: "veyra", el: <VeyraHero />, from: 1.4, w: 1080, h: 1350, bg: "#2a2824", label: "Instagram carousel · skincare", side: "right" },
];
const SLOT = 36; // 3 beats a piece
const WHIP = 9;
const pieceAt = (i: number) => T.range + i * SLOT;
// whips: x (left) at every seam, one goes up for an accent
const WHIPS = ["x", "x", "x", "y", "x", "x", "x", "x"] as const;

const Made: React.FC<{ label: string; style?: React.CSSProperties }> = ({ label, style }) => (
  <div style={{ position: "absolute", display: "flex", alignItems: "center", gap: 26, padding: "26px 40px 26px 26px", background: CARD, border: `2px solid ${LINE}`, borderRadius: 32, boxShadow: "0 30px 80px rgba(0,0,0,0.45)", ...style }}>
    <Check size={72} />
    <div>
      <div style={mono(28, VOLT, { letterSpacing: "0.14em" })}>MADE BY THE AGENT</div>
      <div style={{ ...sans(52, 700), marginTop: 6 }}>{label}</div>
    </div>
  </div>
);

// rendered inside a Sequence that opens WHIP frames before the piece's slot: offsets are relative to it
const PieceWorld: React.FC<{ p: Piece; chip?: number }> = ({ p, chip = 1 }) => {
  const inner = <Sequence from={WHIP - Math.round(p.from * 30)}>{p.el}</Sequence>;
  if (p.side === "full") {
    return (
      <AbsoluteFill style={{ background: p.bg }}>
        {inner}
        <Made label={p.label} style={{ left: 120, bottom: 110, opacity: chip }} />
      </AbsoluteFill>
    );
  }
  const ch = 940;
  const s = ch / p.h;
  const cw = p.w * s;
  const cardX = p.side === "right" ? 1760 - cw : 160;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 90% at ${p.side === "right" ? 72 : 28}% 50%, ${p.bg} 0%, ${INK} 100%)` }}>
      <div style={{ ...abs(cardX, (H - ch) / 2), width: cw, height: ch, borderRadius: 26, overflow: "hidden", boxShadow: "0 0 0 2px rgba(245,244,239,0.12), 0 50px 120px rgba(0,0,0,0.6)" }}>
        <div style={{ position: "absolute", width: p.w, height: p.h, transform: `scale(${s})`, transformOrigin: "0 0" }}>{inner}</div>
      </div>
      {/* the label sits beside the card with a clear gap, measured from the card's edge, never over it */}
      <Made label={p.label} style={p.side === "right" ? { right: W - cardX + 64, top: 440, opacity: chip } : { left: cardX + cw + 64, top: 440, opacity: chip }} />
    </AbsoluteFill>
  );
};

const whipPos = (cut: number, axis: "x" | "y", side: "out" | "in") => (tt: number) => {
  const p = ramp(tt, cut - WHIP / 2, WHIP, EASE.quintInOut);
  const d = (axis === "x" ? W : H) * (side === "out" ? -p : 1 - p);
  return axis === "x" ? { x: d, y: 0 } : { x: 0, y: d };
};
const tf = (q: { x: number; y: number }) => `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
const FILL: React.CSSProperties = { position: "absolute", inset: 0 };

// ─────────────────────────────────────────────── 104-120 the end card

const CIRCLE = { x: 1430, y: 540, r: 320 };

export const PerplexPH: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();

  // the last piece collapses into the circle on the hit
  const chips = ["Free", "Our own film engine", "Real recorded music"];
  return (
    <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
      <Font />
      {t < T.ask ? <Hook t={t} /> : null}
      {t >= T.ask && t < T.picker ? <Asks t={t} /> : null}
      {t >= T.picker && t < T.lock ? <Picker t={t} /> : null}
      {t >= T.lock && t < T.critic ? <Build t={t} /> : null}
      {t >= T.critic && t < T.result ? <Critic t={t} /> : null}

      {/* 64-80 the result, thrown left by the first whip of the range */}
      {t >= T.result && t < T.range + WHIP ? (
        <SpeedBlur id="w-result" pos={whipPos(T.range, "x", "out")} gain={0.12} max={40} style={FILL}>
          <Result t={t} style={{ transform: tf(whipPos(T.range, "x", "out")(t)) }} />
        </SpeedBlur>
      ) : null}

      {/* 80-104 the range: each world rides in under the whip that throws the last one out */}
      {PIECES.map((p, i) => {
        const start = pieceAt(i);
        const inAxis = i === 0 ? "x" : WHIPS[i];
        const next = i + 1 < PIECES.length ? WHIPS[i + 1] : "x"; // the last piece is thrown out by the end card's whip
        const len = SLOT + WHIP + (next ? WHIP : 14);
        const posAt = (tt: number) => {
          const a = whipPos(start, inAxis, "in")(tt);
          const o = next ? whipPos(start + SLOT, next, "out")(tt) : { x: 0, y: 0 };
          return { x: a.x + o.x, y: a.y + o.y };
        };
        const last = i === PIECES.length - 1;
        return (
          <Sequence key={p.key} from={start - WHIP} durationInFrames={len} layout="none">
            <SpeedBlur id={`w-${p.key}`} pos={posAt} gain={0.12} max={40} style={FILL}>
              <AbsoluteFill style={{ transform: tf(posAt(t)) }}>
                <PieceWorld p={p} />
              </AbsoluteFill>
            </SpeedBlur>
          </Sequence>
        );
      })}

      {/* 104-120 the end card, a bookend: the same agent prompt as the opening, now with the install line */}
      {t >= T.end - WHIP ? (
        <SpeedBlur id="w-end" pos={whipPos(T.end, "x", "in")} gain={0.12} max={40} style={FILL}>
          <AbsoluteFill style={{ background: INK, transform: `${tf(whipPos(T.end, "x", "in")(t))} scale(${(1 + 0.035 * ramp(t, T.end, T.total - T.end, EASE.linear)).toFixed(4)})`, transformOrigin: "160px 540px" }}>
            <Img src={staticFile("showcase/ph-hero/logo.png")} style={{ ...abs(160, 84), height: 76, ...blurIn(t, T.end + 2, 8, 8) }} />
            <div style={{ ...abs(160, 196), ...sans(96, 800, PAPER, { lineHeight: 0.98, letterSpacing: "-0.035em", whiteSpace: "pre" }), ...blurIn(t, T.end + 4, 8, 10) }}>{"The free design studio\nfor your AI agent."}</div>
            <InstallPrompt t={t} style={{ left: 160, width: 1600, top: 470 }} />
            <div style={{ ...abs(160, 700), display: "flex", alignItems: "center", gap: 18, opacity: inkUp(t, b(109), 6) }}>
              <span style={{ display: "inline-block", padding: "22px 44px", borderRadius: 60, background: VOLT, ...sans(46, 700, INK, { letterSpacing: "-0.01em" }) }}>perplextheworld.com</span>
              {chips.map((c, i) => (
                <span key={c} style={{ display: "inline-block", padding: "14px 24px", borderRadius: 40, border: "2px solid rgba(245,244,239,0.3)", ...sans(30, 600, PAPER, { letterSpacing: "-0.005em" }), opacity: inkUp(t, b(110) + i * 4, 5) }}>{c}</span>
              ))}
            </div>
          </AbsoluteFill>
        </SpeedBlur>
      ) : null}

      {muted ? null : <Audio src={staticFile("showcase/ph-hero/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};
