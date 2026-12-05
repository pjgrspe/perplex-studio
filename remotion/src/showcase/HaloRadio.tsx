import React from "react";
import { AbsoluteFill, Audio, interpolate, spring, staticFile, useCurrentFrame } from "@perplex/frames";
import { FONT, Grain } from "./shared";
import {
  blurIn,
  Cam,
  camera,
  crashZoom,
  cutTheCurve,
  dip,
  EASE,
  extended,
  type FontSpec,
  GAP,
  layoutStack,
  type StackPlaced,
  flash,
  leakBurn,
  LeakOverlay,
  letters,
  rackFocus,
  ramp,
  type Role,
  shake,
  slotRoll,
  SpeedBlur,
  springOf,
  waterfall,
  zoomThrough,
} from "../studio/motion";

/**
 * HALO — fictional smart radio speaker (energy dial: kinetic). Product: a fabric speaker with a
 * light ring and one tuning dial; Wi-Fi + Bluetooth, 40,000 live stations that play the moment
 * you turn the dial. The app is optional (presets, alarms, multi-room). $149.
 * Use case: a DTC product launch. One 4:5 feed ad plus a 9:16 Reel for Instagram/TikTok.
 * The Reel runs on a 100 BPM grid (one beat = 18 frames exactly).
 */
const H = {
  night: "#0B0820",
  plum: "#2A0F3D",
  magenta: "#FF3D8B",
  amber: "#FFB547",
  cream: "#FFF1E0",
  dim: "rgba(255,241,224,0.22)",
};
export const HALO_BPM = 100;
const BEAT = 18;
export const HALO_FRAMES = BEAT * 24; // 14.4s
const b = (n: number) => Math.round(n * BEAT);

/** Full-frame TV static; the turbulence seed changes every frame so it never sits still. */
const Static: React.FC<{ opacity: number; id: string }> = ({ opacity, id }) => {
  const frame = useCurrentFrame();
  const seed = (frame * 7) % 211;
  if (opacity <= 0.001) return null;
  return (
    <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity, pointerEvents: "none" }}>
      <filter id={`${id}-${seed}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.6" numOctaves="1" seed={seed} />
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.95  0 0 0 0 0.9  3.2 0 0 0 -1.35" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${id}-${seed})`} />
    </svg>
  );
};

const Scanlines: React.FC<{ opacity?: number; gap?: number }> = ({ opacity = 0.18, gap = 4 }) => (
  <AbsoluteFill
    style={{
      background: `repeating-linear-gradient(0deg, rgba(0,0,0,${opacity}) 0 1px, transparent 1px ${gap}px)`,
      pointerEvents: "none",
    }}
  />
);

/** The halo: a magenta-to-amber ring with a soft bloom. `fill` puts static inside the ring. */
export const Halo: React.FC<{ size: number; x: number; y: number; scale?: number; glow?: number; fill?: number; id: string }> = ({
  size,
  x,
  y,
  scale = 1,
  glow = 1,
  fill = 0,
  id,
}) => (
  <div
    style={{
      position: "absolute",
      left: x - size / 2,
      top: y - size / 2,
      width: size,
      height: size,
      transform: `scale(${scale})`,
    }}
  >
    <div
      style={{
        position: "absolute",
        inset: -size * 0.18,
        borderRadius: "50%",
        background: `radial-gradient(circle, transparent 38%, rgba(255,61,139,${0.35 * glow}) 50%, rgba(255,181,71,${0.12 * glow}) 60%, transparent 70%)`,
        filter: `blur(${size * 0.04}px)`,
      }}
    />
    {fill > 0 ? (
      <div style={{ position: "absolute", inset: size * 0.08, borderRadius: "50%", overflow: "hidden", background: "radial-gradient(circle at 50% 40%, #3A1D52, #120A26 70%)" }}>
        <Static opacity={fill} id={`${id}-in`} />
      </div>
    ) : null}
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: "50%",
        background: `conic-gradient(from 200deg, ${H.magenta}, ${H.amber}, ${H.cream}, ${H.amber}, ${H.magenta})`,
        WebkitMask: "radial-gradient(circle, transparent 63%, #000 64%, #000 70%, transparent 71%)",
        mask: "radial-gradient(circle, transparent 63%, #000 64%, #000 70%, transparent 71%)",
      }}
    />
  </div>
);

/** Radio tuning scale, 88 to 108 MHz, with a needle at `mhz`. */
const Dial: React.FC<{ mhz: number; width: number; color?: string }> = ({ mhz, width, color = H.cream }) => {
  const ticks = [];
  for (let i = 0; i <= 40; i++) {
    const major = i % 4 === 0;
    ticks.push(
      <div
        key={i}
        style={{
          position: "absolute",
          left: (i / 40) * width,
          bottom: 0,
          width: 2,
          height: major ? 34 : 16,
          background: color,
          opacity: major ? 0.8 : 0.4,
        }}
      />,
    );
  }
  const labels = [88, 92, 96, 100, 104, 108];
  return (
    <div style={{ position: "relative", width, height: 90 }}>
      {labels.map((l) => (
        <div
          key={l}
          style={{
            position: "absolute",
            left: ((l - 88) / 20) * width - 30,
            width: 60,
            top: 0,
            textAlign: "center",
            fontFamily: FONT.mono,
            fontSize: 20,
            color,
            opacity: 0.6,
          }}
        >
          {l}
        </div>
      ))}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 40 }}>{ticks}</div>
      <div
        style={{
          position: "absolute",
          left: ((mhz - 88) / 20) * width - 2,
          bottom: -14,
          width: 4,
          height: 74,
          background: H.magenta,
          boxShadow: `0 0 18px ${H.magenta}`,
        }}
      />
    </div>
  );
};

export const Sky: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `linear-gradient(180deg, ${H.night} 0%, ${H.plum} 46%, #6B1748 72%, #C2364F 88%, ${H.amber} 100%)`,
    }}
  />
);

// ─────────────────────────────────────────────────────────────── cover (1:1)

// ─────────────────────────────────────────────────────────────── the product

const COLORWAYS = {
  charcoal: { body: "#211C2A", hi: "#3A3346", dot: "rgba(0,0,0,0.45)", label: "Charcoal" },
  sand: { body: "#CDBDA3", hi: "#E8DCC8", dot: "rgba(70,50,30,0.30)", label: "Sand" },
  plum: { body: "#4A2350", hi: "#6B3A72", dot: "rgba(0,0,0,0.35)", label: "Plum" },
};
type Colorway = keyof typeof COLORWAYS;

/**
 * Halo speaker, drawn at a 520px-wide reference size. `on` lights the ring (0..1), `knob` turns
 * the dial (degrees, read as knurl travel), `mhz` drives the little display.
 */
export const Speaker: React.FC<{ on: number; knob: number; mhz: number; colorway?: Colorway; width?: number; id: string }> = ({
  on,
  knob,
  mhz,
  colorway = "charcoal",
  width = 520,
  id,
}) => {
  const c = COLORWAYS[colorway];
  const k = width / 520;
  return (
    <div style={{ position: "relative", width, height: 700 * k }}>
      {/* contact shadow */}
      <div style={{ position: "absolute", left: 30 * k, right: 30 * k, bottom: -18 * k, height: 50 * k, borderRadius: "50%", background: "rgba(0,0,0,0.55)", filter: `blur(${22 * k}px)` }} />
      {/* dial knob on top */}
      <div
        style={{
          position: "absolute",
          left: 330 * k,
          top: 0,
          width: 120 * k,
          height: 70 * k,
          borderRadius: `${14 * k}px ${14 * k}px ${4 * k}px ${4 * k}px`,
          background: `repeating-linear-gradient(90deg, #8E8494 0 ${3 * k}px, #4B4452 ${3 * k}px ${7 * k}px)`,
          backgroundPositionX: `${(knob / 360) * 120 * k}px`,
          boxShadow: `inset 0 ${8 * k}px ${10 * k}px rgba(255,255,255,0.25), inset 0 -${10 * k}px ${12 * k}px rgba(0,0,0,0.5)`,
        }}
      />
      {/* body */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 56 * k,
          width,
          height: 640 * k,
          borderRadius: 70 * k,
          background: `radial-gradient(circle at 1px 1px, ${c.dot} 1.4px, transparent 1.6px) 0 0 / ${9 * k}px ${9 * k}px, linear-gradient(160deg, ${c.hi} 0%, ${c.body} 45%, ${c.body} 100%)`,
          boxShadow: `inset 0 ${3 * k}px 0 rgba(255,255,255,0.18), inset 0 -${30 * k}px ${60 * k}px rgba(0,0,0,0.35), 0 ${40 * k}px ${80 * k}px rgba(0,0,0,0.35)`,
          overflow: "hidden",
        }}
      >
        {/* light ring: dark when off, glowing when on */}
        <div style={{ position: "absolute", left: 260 * k - 190 * k, top: 250 * k - 190 * k, width: 380 * k, height: 380 * k }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              background: "#120E18",
              WebkitMask: "radial-gradient(circle, transparent 63%, #000 64%, #000 70%, transparent 71%)",
              mask: "radial-gradient(circle, transparent 63%, #000 64%, #000 70%, transparent 71%)",
            }}
          />
          <div style={{ position: "absolute", inset: 0, opacity: on }}>
            <Halo size={380 * k} x={190 * k} y={190 * k} glow={1.2} id={`${id}-ring`} />
          </div>
        </div>
        {/* display */}
        <div
          style={{
            position: "absolute",
            left: 260 * k - 90 * k,
            top: 520 * k,
            width: 180 * k,
            height: 56 * k,
            borderRadius: 12 * k,
            background: "#0E0A12",
            boxShadow: `inset 0 ${2 * k}px ${6 * k}px rgba(0,0,0,0.8)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONT.mono,
            fontWeight: 500,
            fontSize: 30 * k,
            color: H.amber,
            textShadow: `0 0 ${10 * k}px rgba(255,181,71,0.7)`,
            opacity: 0.35 + 0.65 * Math.max(on, 0.4),
          }}
        >
          {mhz.toFixed(1)}
        </div>
      </div>
    </div>
  );
};

const Wordmark: React.FC<{ t: number; at: number; size?: number; opacity?: number }> = ({ t, at, size = 40, opacity = 1 }) => (
  <div style={{ display: "flex", fontFamily: FONT.display, fontWeight: 700, fontSize: size, lineHeight: 1, letterSpacing: "0.32em", color: H.cream, opacity, paddingLeft: "0.32em" }}>
    {letters("HALO").map((ch, i) => {
      const s = blurIn(t, at + i * 2, 5, 8);
      return (
        <span key={i} style={{ filter: s.filter, opacity: 0.3 + 0.7 * s.opacity, visibility: t >= at + i * 2 ? "visible" : "hidden" }}>
          {ch}
        </span>
      );
    })}
  </div>
);

// ─────────────────────────────────────────────────────────────── feed ad (4:5)

export const HaloAd: React.FC = () => (
  <AbsoluteFill style={{ background: H.night, overflow: "hidden" }}>
    <Sky />
    <div style={{ position: "absolute", left: 0, right: 0, top: 1046, bottom: 0, background: `linear-gradient(180deg, #3A0D35 0%, ${H.night} 100%)` }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 1046, height: 2, background: H.cream, opacity: 0.35 }} />
    <div style={{ position: "absolute", left: 300, top: 410 }}>
      <Speaker on={1} knob={40} mhz={101.7} width={480} id="ad" />
    </div>
    <div style={{ position: "absolute", left: 64, top: 64, right: 64, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
      <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 40, letterSpacing: "0.32em", color: H.cream }}>HALO</div>
      <div style={{ fontFamily: FONT.mono, fontSize: 22, letterSpacing: "0.08em", color: H.cream, opacity: 0.7 }}>SMART RADIO</div>
    </div>
    <div style={{ position: "absolute", left: 60, top: 152, fontFamily: FONT.serif, fontStyle: "italic", fontSize: 104, lineHeight: 0.95, color: H.cream }}>
      40,000 stations.
      <br />
      One dial.
    </div>
    <div style={{ position: "absolute", left: 64, right: 64, bottom: 64, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
      <div style={{ fontFamily: FONT.mono, fontSize: 22, lineHeight: 1.6, color: H.cream, opacity: 0.75 }}>
        WI-FI + BLUETOOTH · 360° SOUND
        <br />
        20-HOUR BATTERY · APP OPTIONAL
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 56, color: H.cream }}>$149</div>
        <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 26, color: H.night, background: H.amber, borderRadius: 999, padding: "16px 30px" }}>Shop now</div>
      </div>
    </div>
    <Scanlines opacity={0.12} />
    <Grain opacity={0.12} />
  </AbsoluteFill>
);

// ─────────────────────────────────────────────────────────────── Reel (9:16)
//
// Shot plan (beats; one beat = 18f). Every seam has a cause on screen:
//   0-4   hook       static; camera tight on the dial as a hand-less turn tunes it; pull back to
//                    reveal the speaker; the ring lights when the station locks (b3.4)
//   4     seam       crash zoom INTO the lit ring; the next world grows out of it (same Z sign)
//   4-8   pitch      "Turn the dial. It's already playing. The app is optional." focus in, dead still;
//                    then a half-beat of silence and a 3f dip
//   8     seam       hit: shake + flash; "40,000 live stations" with a station wheel that tunes
//   12    seam       cut the curve to the specs (sound, battery); waterfall entries
//   16    seam       light-leak burn; product hero arrives on a pull, colourways cascade in
//   20    seam       rack focus to the end card: line focuses in, price stamps, CTA
//   22.5  out        tune back out into static

const SERIF_I: FontSpec = { family: FONT.serif, style: "italic", weight: 400 };
const DISPLAY: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: -0.035 };

const DROP: React.CSSProperties = {
  fontFamily: FONT.display,
  fontWeight: 700,
  lineHeight: 0.92,
  letterSpacing: "-0.035em",
  whiteSpace: "nowrap",
};

/** The station name tunes through a wheel, like turning the dial. */
const StationWheel: React.FC<{ t: number; starts: number[]; size: number }> = ({ t, starts, size }) => {
  const rows = ["Jazz · Lisbon", "News · Tokyo", "Afrobeats · Lagos", "Soul · Chicago", "Lo-fi · Seoul"];
  const idx = slotRoll(t, starts, 8);
  const lh = size * 1.35;
  return (
    <div style={{ position: "relative", height: lh * 3, width: 900, overflow: "hidden", WebkitMaskImage: "linear-gradient(180deg, transparent, #000 30%, #000 70%, transparent)" }}>
      {rows.map((r, i) => {
        const d = i - idx;
        const ad = Math.min(Math.abs(d), 2);
        return (
          <div
            key={r}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: lh + d * lh,
              textAlign: "center",
              fontFamily: FONT.mono,
              fontWeight: 500,
              fontSize: size,
              color: 1 - 2.4 * ad > 0 ? H.amber : H.cream,
              opacity: Math.max(0, 1 - 0.6 * ad),
              filter: ad > 0.05 ? `blur(${(ad * 3).toFixed(2)}px)` : undefined,
            }}
          >
            {r}
          </div>
        );
      })}
    </div>
  );
};

const Cascade: React.FC<{ t: number; at: number; items: { text: string; role: Role; style: React.CSSProperties }[]; gap?: number }> = ({ t, at, items, gap = 5 }) => {
  const w = waterfall(t, at, items.map((i) => i.role), { gap });
  return (
    <>
      {items.map((it, i) => (
        <div key={i} style={{ ...it.style, visibility: w[i].visible ? "visible" : "hidden", transform: `translateY(${w[i].y}px)` }}>
          {it.text}
        </div>
      ))}
    </>
  );
};

/** clean: no TV texture (static, scanlines). For quoting a shot of this Reel inside another film, where the texture reads as a glitch. */
export const HaloReel: React.FC<{ muted?: boolean; clean?: boolean }> = ({ muted = false, clean = false }) => {
  const t = useCurrentFrame();

  // ── HOOK: tight on the dial, pull back to the product. Station locks at b3.4.
  const cam = camera(t, [
    { t: 0, x: 130, y: -330, scale: 2.6 },
    { t: b(1.8), x: 130, y: -330, scale: 2.6 },
    { t: b(3.3), x: 0, y: 0, scale: 1, ease: EASE.arrive },
  ]);
  const tuneP = ramp(t, 4, b(3.4) - 4, EASE.travel);
  const mhz = interpolate(tuneP, [0, 0.6, 0.85, 1], [88.1, 104.3, 100.9, 101.7]);
  const knob = tuneP * 300;
  const lock = ramp(t, b(3.4), 6, EASE.arrive);
  const staticAmt = interpolate(t, [0, b(3.2), b(3.5)], [0.9, 0.55, 0.1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const outro = ramp(t, b(22.5), b(1.5), EASE.travel);

  // ── seams
  const crash = t < b(4) ? crashZoom(t, b(4), 6, 6, 7) : 1;
  const pitchIn = zoomThrough(t, b(4), { enterDur: 16, blur: 14 });
  const hit8 = shake(t, b(8), 20, 2.1);
  const flash8 = flash(t, b(8), 1, 7, 0.85);
  const cut12 = cutTheCurve(t, b(12), { dx: -260, exitDur: 9, enterDur: 13 });
  const cutPos = (tt: number) => ({ x: cutTheCurve(tt, b(12), { dx: -260, exitDur: 9, enterDur: 13 }).x, y: 0 });
  const leak = leakBurn(t, b(16), 16, 26);
  const heroIn = zoomThrough(t, b(16), { pull: true, enterDur: 18, blur: 16 });
  const heroCreep = 1 + 0.035 * extended(ramp(t, b(16), b(4), EASE.linear));
  const rack = rackFocus(t, b(20), { peak: 14, half: 7 });

  const inHook = t < b(4);
  const inPitch = t >= b(4) && t < b(8);
  const inStations = t >= b(8) && t < b(12);
  const inSpecs = t >= b(12) && t < b(16);
  const inHero = t >= b(16) && t < b(20);
  const inEnd = t >= b(20);
  const barHit = (at: number) => (t >= at ? interpolate(t - at, [0, 9], [1.08, 1], { extrapolateRight: "clamp" }) : 1);

  // Every stack inside a ring is laid out by ink (cap-top to baseline) with GAP tokens, centred on
  // the ring, and each line sized to the ring's clear circle at its height (motion-craft §layout).
  const MONO: FontSpec = { family: FONT.mono, weight: 400, letterSpacingEm: 0.08 };
  const WM: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: 0.32 };
  const DROP_RING = { cy: 940, r: 416 * 0.95 };
  const pitchL = layoutStack(
    [
      { text: "Turn the dial.", font: SERIF_I, maxSize: 120, lineHeight: 1.05 },
      { text: "It's already playing.", font: SERIF_I, maxSize: 120, lineHeight: 1.05, gap: GAP.line },
      { text: "The app is optional.", font: SERIF_I, maxSize: 120, lineHeight: 1.05, gap: GAP.group },
    ],
    { cy: 960, r: 472 * 0.94 },
  );
  const stL = layoutStack(
    [
      { text: "40,000", font: DISPLAY, maxSize: 230, lineHeight: 0.92 },
      { text: "live stations", font: DISPLAY, maxSize: 96, lineHeight: 0.92, gap: GAP.lockup },
      { block: { w: 700, h: 3 * 54 }, gap: GAP.group },
    ],
    DROP_RING,
  );
  const spL = layoutStack(
    [
      { text: "360° sound", font: DISPLAY, maxSize: 124, lineHeight: 0.92 },
      { text: "WI-FI · BLUETOOTH · MULTI-ROOM", font: MONO, maxSize: 30, lineHeight: 1.2, gap: GAP.label },
      { text: "20 hours", font: DISPLAY, maxSize: 132, lineHeight: 0.92, gap: GAP.section },
      { text: "ON ONE CHARGE", font: MONO, maxSize: 30, lineHeight: 1.2, gap: GAP.label },
    ],
    DROP_RING,
  );
  const endL = layoutStack(
    [
      { text: "HALO", font: WM, maxSize: 60, lineHeight: 1 },
      { text: "40,000 stations.", font: SERIF_I, maxSize: 104, lineHeight: 1, gap: GAP.group },
      { text: "One dial.", font: SERIF_I, maxSize: 104, lineHeight: 1, gap: GAP.line },
      { block: { w: 480, h: 92 }, gap: GAP.group },
    ],
    { cy: 900, r: 378 * 0.95 },
  );
  const abs = (p: StackPlaced): React.CSSProperties => ({ position: "absolute", top: p.top, left: 0, right: 0, textAlign: "center", fontSize: p.size, lineHeight: p.lineHeight });

  const pitchLine = (text: string, at: number, p: StackPlaced, color: string = H.cream) => {
    const s = blurIn(t, at, 5, 8);
    return (
      <div style={{ ...abs(p), fontFamily: FONT.serif, fontStyle: "italic", color, filter: s.filter, opacity: s.opacity, visibility: t >= at ? "visible" : "hidden" }}>
        {text}
      </div>
    );
  };

  return (
    <AbsoluteFill style={{ background: H.night, overflow: "hidden" }}>
      <AbsoluteFill style={{ filter: leak.grade }}>
        {/* ───── HOOK */}
        {inHook ? (
          <AbsoluteFill style={{ transform: `scale(${crash})`, transformOrigin: "540px 896px", filter: crash > 1.02 ? `blur(${Math.min(12, (crash - 1) * 2.4)}px)` : undefined }}>
            <Cam cam={cam} origin="540px 960px">
              <Sky />
              <div style={{ position: "absolute", left: 280, top: 590 }}>
                <Speaker on={lock} knob={knob} mhz={mhz} id="hook" />
              </div>
            </Cam>
            <div style={{ position: "absolute", top: 1180, width: "100%", textAlign: "center" }}>
              {(() => {
                const s = blurIn(t, b(0.6), 6, 8);
                return (
                  <div style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: 96, color: H.cream, filter: s.filter, opacity: s.opacity * (1 - ramp(t, b(2.6), 8, EASE.exit)) }}>
                    Remember the dial?
                  </div>
                );
              })()}
            </div>
            <div style={{ position: "absolute", top: 1540, width: "100%", display: "flex", justifyContent: "center" }}>
              <Wordmark t={t} at={b(3.4)} size={46} />
            </div>
          </AbsoluteFill>
        ) : null}

        {/* ───── PITCH: grows out of the ring, then dead still */}
        {inPitch ? (
          <AbsoluteFill>
            {/* the sky stays full-bleed and steady; only the ring grows in (a scaled sky showed its edges as a box) */}
            <Sky />
            <AbsoluteFill style={{ transform: `scale(${pitchIn.scale})`, filter: pitchIn.blur > 0.1 ? `blur(${pitchIn.blur}px)` : undefined, opacity: 0.55 + 0.45 * pitchIn.opacity }}>
              <Halo size={1500} x={540} y={960} glow={0.8} id="pitch" />
            </AbsoluteFill>
            {pitchLine("Turn the dial.", b(4.4), pitchL[0])}
            {pitchLine("It's already playing.", b(5.2), pitchL[1])}
            {pitchLine("The app is optional.", b(6.4), pitchL[2], H.amber)}
            <AbsoluteFill style={{ background: "#000", opacity: dip(t, b(8), 3, 0.45) }} />
          </AbsoluteFill>
        ) : null}

        {/* ───── STATIONS + SPECS share the ring stage */}
        {inStations || inSpecs ? (
          <AbsoluteFill style={{ transform: `translate(${hit8.x}px, ${hit8.y}px)` }}>
            <Sky />
            <Halo size={1320} x={540} y={940} scale={inStations ? barHit(b(8)) : barHit(b(12))} glow={1.3} fill={0.14} id="drop" />
          </AbsoluteFill>
        ) : null}
        {inStations || (t >= b(12) - 9 && t < b(12)) ? (
          <AbsoluteFill style={{ transform: `translate(${hit8.x}px, ${hit8.y}px)` }}>
            <SpeedBlur
              id="st-out"
              pos={cutPos}
              max={14}
              style={{ position: "absolute", inset: 0, transform: `translateX(${cut12.side === "out" ? cut12.x : 0}px)`, opacity: cut12.side === "out" ? cut12.opacity : 1 }}
            >
              {(() => {
                const w = waterfall(t, b(8), ["anchor", "normal"], { gap: 5 });
                return (
                  <>
                    <div style={{ ...DROP, ...abs(stL[0]), color: H.cream, visibility: w[0].visible ? "visible" : "hidden", transform: `translateY(${w[0].y}px)` }}>40,000</div>
                    <div style={{ ...DROP, ...abs(stL[1]), color: H.amber, visibility: w[1].visible ? "visible" : "hidden", transform: `translateY(${w[1].y}px)` }}>live stations</div>
                  </>
                );
              })()}
              <div style={{ position: "absolute", top: stL[2].inkTop, left: 0, right: 0, display: "flex", justifyContent: "center", visibility: t >= b(9) ? "visible" : "hidden" }}>
                <StationWheel t={t} starts={[b(9.5), b(10), b(10.5), b(11)]} size={40} />
              </div>
            </SpeedBlur>
          </AbsoluteFill>
        ) : null}
        {inSpecs ? (
          <AbsoluteFill>
            <SpeedBlur id="sp-in" pos={cutPos} max={14} style={{ position: "absolute", inset: 0, transform: `translateX(${cut12.x}px)`, opacity: cut12.opacity }}>
              <div style={{ ...DROP, ...abs(spL[0]), color: H.cream }}>360° sound</div>
              <div style={{ ...abs(spL[1]), fontFamily: FONT.mono, letterSpacing: "0.08em", color: H.cream, opacity: 0.72 }}>WI-FI · BLUETOOTH · MULTI-ROOM</div>
              {(() => {
                const w = waterfall(t, b(13.5), ["anchor", "light"], { gap: 4 });
                return (
                  <>
                    <div style={{ ...DROP, ...abs(spL[2]), color: H.amber, visibility: w[0].visible ? "visible" : "hidden", transform: `translateY(${w[0].y}px)` }}>20 hours</div>
                    <div style={{ ...abs(spL[3]), fontFamily: FONT.mono, letterSpacing: "0.08em", color: H.cream, opacity: 0.72, visibility: w[1].visible ? "visible" : "hidden", transform: `translateY(${w[1].y}px)` }}>
                      ON ONE CHARGE
                    </div>
                  </>
                );
              })()}
            </SpeedBlur>
          </AbsoluteFill>
        ) : null}
        {flash8 > 0 ? <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, ${H.cream}, ${H.magenta} 70%)`, opacity: flash8, mixBlendMode: "screen" }} /> : null}

        {/* ───── HERO: product arrives on a pull; colourways cascade */}
        {inHero ? (
          <AbsoluteFill style={{ filter: rack.blur > 0.1 ? `blur(${rack.blur}px)` : undefined }}>
            <Sky />
            <div style={{ position: "absolute", left: 0, right: 0, top: 1290, bottom: 0, background: `linear-gradient(180deg, #3A0D35 0%, ${H.night} 100%)` }} />
            <div
              style={{
                position: "absolute",
                left: 260,
                top: 560,
                transformOrigin: "50% 100%",
                transform: `scale(${heroIn.scale * heroCreep * rack.scale})`,
                filter: heroIn.blur > 0.1 ? `blur(${heroIn.blur}px)` : undefined,
                opacity: heroIn.opacity,
              }}
            >
              <Speaker on={1} knob={300} mhz={101.7} width={560} id="hero" />
            </div>
            <div style={{ position: "absolute", top: 1420, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 40 }}>
              {(() => {
                const w = waterfall(t, b(17.5), ["anchor", "normal", "normal"], { gap: 4 });
                return (Object.keys(COLORWAYS) as Colorway[]).map((k, i) => (
                  <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, visibility: w[i].visible ? "visible" : "hidden", transform: `translateY(${w[i].y * 0.6}px)` }}>
                    <div style={{ width: 64, height: 64, borderRadius: "50%", background: `linear-gradient(160deg, ${COLORWAYS[k].hi}, ${COLORWAYS[k].body})`, border: `3px solid ${i === 0 ? H.amber : "rgba(255,241,224,0.3)"}` }} />
                    <div style={{ fontFamily: FONT.mono, fontSize: 24, color: H.cream, opacity: 0.8 }}>{COLORWAYS[k].label.toUpperCase()}</div>
                  </div>
                ));
              })()}
            </div>
            <div style={{ position: "absolute", top: 300, width: "100%", display: "flex", justifyContent: "center" }}>
              <Wordmark t={t} at={b(16.4)} size={52} />
            </div>
          </AbsoluteFill>
        ) : null}

        {/* ───── END CARD */}
        {inEnd ? (
          <AbsoluteFill style={{ filter: rack.blur > 0.1 ? `blur(${rack.blur}px)` : undefined, transform: `scale(${rack.scale})` }}>
            <Sky />
            <Halo size={1200} x={540} y={900} glow={1.1} fill={0.22} id="end" />
            <div style={{ ...abs(endL[0]), display: "flex", justifyContent: "center" }}>
              <Wordmark t={t} at={b(20.1)} size={endL[0].size} />
            </div>
            {(["40,000 stations.", "One dial."] as const).map((line, i) => {
              const s = blurIn(t, b(20.4 + i * 0.4), 6, 10);
              return (
                <div key={line} style={{ ...abs(endL[1 + i]), fontFamily: FONT.serif, fontStyle: "italic", color: H.cream, filter: s.filter, opacity: s.opacity }}>
                  {line}
                </div>
              );
            })}
            {(() => {
              const at = b(21.2);
              const sp = t >= at ? spring({ frame: t - at, fps: 30, config: springOf(0.55, 260) }) : 0;
              const sh = shake(t, at + 2, 6, 1.4);
              return (
                <div
                  style={{
                    position: "absolute",
                    top: endL[3].inkTop,
                    height: 92,
                    left: 0,
                    right: 0,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 24,
                    transform: `translate(${sh.x}px, ${sh.y}px) scale(${interpolate(sp, [0, 1], [1.8, 1])})`,
                    visibility: t >= at ? "visible" : "hidden",
                  }}
                >
                  <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 64, lineHeight: 1, color: H.cream }}>$149</div>
                  <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 34, lineHeight: 1, color: H.night, background: H.amber, borderRadius: 999, padding: "22px 38px" }}>Shop now</div>
                </div>
              );
            })()}
            <div style={{ position: "absolute", bottom: 300, left: 0, right: 0, textAlign: "center", fontFamily: FONT.mono, fontSize: 28, letterSpacing: "0.08em", color: H.cream, opacity: 0.72 * ramp(t, b(21.8), 8) }}>
              APP OPTIONAL · FREE SHIPPING
            </div>
          </AbsoluteFill>
        ) : null}

        <LeakOverlay e={leak.e} sweep={leak.sweep} w={1080} h={1920} colors={[H.magenta, "#ff5a1f", H.amber]} />
      </AbsoluteFill>

      {clean ? null : <Static opacity={Math.max(inHook ? staticAmt : 0.06, outro * 0.95)} id="reel-static" />}
      {clean ? null : <Scanlines opacity={0.16} />}
      <Grain opacity={0.13} />
      {muted ? null : <Audio src={staticFile("showcase/halo/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};
