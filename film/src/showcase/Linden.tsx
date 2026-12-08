import React from "react";
import { AbsoluteFill, Audio, Img, interpolateColors, OffthreadVideo, staticFile } from "@perplex/frames";
import { FONT } from "./shared";
import { blurIn, EASE, inkUp, ramp, useTime, waterfall } from "../studio/motion";
import HOURS from "./linden-hours.json";

/**
 * 8 LINDEN ROW: fictional home for sale, listed by the fictional agency Alder Vane.
 * Use case: the agent's listing Reel (9:16) plus two carousel slides (cover, floor plan).
 * Idea: light sells homes, so the film is one day of it. The picture is a 3D model lit by a real
 * sun path (docs/gallery/scenes/linden.html); the clock on screen reads that same sun.
 * Grid: 100 BPM, one beat = 18 frames. 34 beats = 612 frames = 20.4s.
 *
 * Shot plan (beats)
 *   0      Dawn. The whole house; "One day at 8 Linden Row."
 *   2-5    The roof and street wall lift off; the camera dives into the bedroom, arriving on 6.
 *   6-10   7 AM. Sun comes in through the east window and crosses the wall.
 *   10-12  seam  camera travels west through the house while the clock races to noon.
 *   12-16  Kitchen and dining table, south light.
 *   16-18  seam  travels west again, clock races to evening.
 *   18-22  Deck and pool at sunset.
 *   22-26  Pull back; the roof comes down and lands on 26 (hit) at dusk.
 *   26.5   Windows light one by one. Address, specs, price, open house, "Book a viewing".
 */
const C = { ink: "#2E2620", cream: "#FBF3E6", lamp: "#FFC98A", terra: "#B4532F" };
const b = (n: number) => Math.round(n * 18);
export const LINDEN_FRAMES = b(34);
const M = 84;
const hours = HOURS as number[];

const clock = (h: number) => {
  const m = Math.round(h * 60);
  const hh = Math.floor(m / 60);
  return `${((hh + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
};

const serif = (size: number): React.CSSProperties => ({ fontFamily: FONT.serif, fontSize: size, lineHeight: 0.98, letterSpacing: "-0.015em", whiteSpace: "nowrap" });
const sans = (size: number, weight = 500): React.CSSProperties => ({ fontFamily: FONT.sans, fontWeight: weight, fontSize: size, lineHeight: 1.2, whiteSpace: "nowrap" });

type Stop = { from: number; to: number; lines: [string, string]; entry: "fall" | "ink" | "focus" };
const STOPS: Stop[] = [
  { from: b(5), to: b(10), lines: ["Breakfast", "in bed."], entry: "fall" },
  { from: b(11), to: b(16), lines: ["Lunch in the", "south light."], entry: "ink" },
  { from: b(17), to: b(22), lines: ["Sunset from", "the deck."], entry: "focus" },
];

const Caption: React.FC<{ t: number; s: Stop }> = ({ t, s }) => {
  if (t < s.from || t >= s.to + 8) return null;
  const out = ramp(t, s.to, 8, EASE.exit);
  const fall = waterfall(t, s.from, ["normal", "anchor"], { gap: 5 });
  const line = (i: number): React.CSSProperties => {
    if (s.entry === "fall") return { visibility: fall[i].visible ? "visible" : "hidden", transform: `translateY(${fall[i].y}px)` };
    if (s.entry === "ink") return { opacity: inkUp(t, s.from + i * 5, 10) };
    return blurIn(t, s.from + i * 4, 9, 14);
  };
  return (
    <div style={{ position: "absolute", left: M - 4, top: 338, ...serif(104), color: C.ink, opacity: 1 - out, transform: `translateX(${50 * out}px)` }}>
      {s.lines.map((l, i) => (
        <div key={l} style={line(i)}>{l}</div>
      ))}
    </div>
  );
};

const Hook: React.FC<{ t: number }> = ({ t }) => {
  const out = ramp(t, b(2.4), 8, EASE.exit);
  if (out >= 1) return null;
  return (
    // leaves upward with the roof
    <div style={{ position: "absolute", left: M, top: 272, color: C.ink, opacity: 1 - out, transform: `translateY(${-160 * out}px)` }}>
      <div style={{ ...sans(40, 600), color: C.terra }}>Just listed</div>
      <div style={{ ...serif(150), marginTop: 20, marginLeft: -5 }}>
        One day at
        <br />
        8 Linden Row.
      </div>
    </div>
  );
};

const Clock: React.FC<{ t: number }> = ({ t }) => {
  if (t < b(4.5) || t >= b(24)) return null;
  const h = hours[Math.min(hours.length - 1, Math.max(0, Math.round(t)))];
  const f = blurIn(t, b(4.5), 8, 10);
  const out = ramp(t, b(23.5), 8, EASE.exit);
  // ink on the day sky, cream on the dusk sky; swaps in a few frames while nothing else is on screen
  const color = interpolateColors(h, [18.95, 19.05], [C.ink, C.cream]);
  return (
    <div style={{ position: "absolute", left: M, top: 254, ...sans(50, 600), fontVariantNumeric: "tabular-nums", color, filter: f.filter, opacity: f.opacity * (1 - out) }}>
      {clock(h)}
    </div>
  );
};

const End: React.FC<{ t: number }> = ({ t }) => {
  if (t < b(26)) return null;
  const f = blurIn(t, b(26), 10, 16);
  const specs = inkUp(t, b(26.75), 10);
  const low = inkUp(t, b(27.5), 10);
  const cta = ramp(t, b(28), 12, EASE.arrive);
  return (
    <div style={{ color: C.cream }}>
      <div style={{ position: "absolute", left: M - 5, top: 268, ...serif(164), filter: f.filter, opacity: f.opacity }}>8 Linden Row</div>
      <div style={{ position: "absolute", left: M, top: 460, ...sans(44), opacity: specs }}>2 bed · 1 bath · 969 sq ft · pool</div>
      <div style={{ position: "absolute", left: M, top: 528, ...sans(64, 600), color: C.lamp, opacity: specs }}>$685,000</div>
      <div style={{ position: "absolute", left: M, top: 1300, ...sans(44, 600), opacity: low }}>Open house Saturday, 11 to 1</div>
      <div style={{ position: "absolute", left: M, top: 1392, width: 1080 - 2 * M, height: 120, borderRadius: 60, background: C.lamp, color: C.ink, display: "flex", alignItems: "center", justifyContent: "center", ...sans(42, 600), opacity: cta, transform: `scale(${0.95 + 0.05 * cta})` }}>
        Book a viewing · link in bio
      </div>
      <div style={{ position: "absolute", left: M, top: 1546, ...sans(30), opacity: 0.75 * cta }}>Listed by Alder Vane Homes</div>
    </div>
  );
};

export const LindenReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();
  return (
    <AbsoluteFill style={{ background: "#2F3456", overflow: "hidden" }}>
      <OffthreadVideo src={staticFile("showcase/linden/day.mp4")} muted style={{ width: "100%", height: "100%" }} />
      <Hook t={t} />
      <Clock t={t} />
      {STOPS.map((s) => (
        <Caption key={s.from} t={t} s={s} />
      ))}
      <End t={t} />
      {muted ? null : <Audio src={staticFile("showcase/linden/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── carousel (4:5)

export const LindenCover: React.FC = () => (
  <AbsoluteFill style={{ color: C.cream }}>
    <Img src={staticFile("showcase/linden/cover.jpg")} style={{ position: "absolute", inset: 0 }} />
    <div style={{ position: "absolute", left: 72, top: 72, ...sans(36, 600), color: C.lamp }}>Just listed</div>
    <div style={{ position: "absolute", left: 67, top: 126, ...serif(168) }}>8 Linden Row</div>
    <div style={{ position: "absolute", left: 72, top: 314, ...sans(40) }}>2 bed · 1 bath · 969 sq ft · pool</div>
    <div style={{ position: "absolute", left: 72, right: 72, bottom: 72, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
      <div>
        <div style={{ ...sans(72, 600), lineHeight: 1 }}>$685,000</div>
        <div style={{ ...sans(34), marginTop: 18 }}>Open house Saturday, 11 to 1</div>
      </div>
      <div style={{ height: 88, padding: "0 38px", borderRadius: 44, background: C.lamp, color: C.ink, display: "flex", alignItems: "center", ...sans(32, 600) }}>Book a viewing</div>
    </div>
  </AbsoluteFill>
);

/** Metres on the model to pixels on the top-down plate (20.5 m across 1080 px, centred on -0.6, -0.5). */
const PX = 1080 / 20.5;
const plan = (x: number, z: number) => ({ left: 540 + (x + 0.6) * PX, top: 675 + (z + 0.5) * PX });
const ROOMS = [
  { n: "Living", d: "Kitchen and dining", x: -1.2, z: 0.1 },
  { n: "Bedroom", d: "18 × 10 ft", x: 5.5, z: 3.05 },
  { n: "Bedroom", d: "10 × 10 ft", x: 5.95, z: -1.3 },
  { n: "Bath", d: "", x: 3.2, z: -1.6 },
  { n: "Deck", d: "", x: -6.45, z: 4.05 },
];

export const LindenPlan: React.FC = () => (
  <AbsoluteFill style={{ color: C.ink }}>
    <Img src={staticFile("showcase/linden/plan.jpg")} style={{ position: "absolute", inset: 0 }} />
    <div style={{ position: "absolute", left: 67, top: 72, ...serif(132) }}>
      Follow
      <br />
      the sun.
    </div>
    {ROOMS.map((r) => (
      <div key={r.n + r.x} style={{ position: "absolute", ...plan(r.x, r.z), transform: "translate(-50%, -50%)", padding: "8px 16px", borderRadius: 10, background: "rgba(251,243,230,0.94)", textAlign: "center" }}>
        <div style={sans(26, 600)}>{r.n}</div>
        {r.d ? <div style={{ ...sans(22), marginTop: 2 }}>{r.d}</div> : null}
      </div>
    ))}
    <div style={{ position: "absolute", left: 72, right: 72, bottom: 72, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
      <div style={{ ...sans(34), lineHeight: 1.35 }}>
        Morning: bedrooms. Noon: dining.
        <br />
        Evening: deck and pool.
      </div>
      <div style={{ height: 88, padding: "0 38px", borderRadius: 44, background: C.ink, color: C.cream, display: "flex", alignItems: "center", ...sans(32, 600) }}>Book a viewing</div>
    </div>
  </AbsoluteFill>
);
