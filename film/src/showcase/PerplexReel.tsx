import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, OffthreadVideo, Sequence, staticFile } from "@perplex/frames";
import { blurIn, crashZoom, EASE, inkUp, rackFocus, ramp, shake, SpeedBlur, useTime, waterfall } from "../studio/motion";
import { Stage3D } from "../studio/Stage3D";
import { FerroPreview } from "./Ferro";
import { HaldenFilm } from "./Halden";
import { HaloReel } from "./HaloRadio";
import { LindenReel } from "./Linden";
import { NinthRoomTeaser } from "./NinthRoom";
import { SandlarkReel } from "./Sandlark";
import { SpokewellReel } from "./Spokewell";
import { VeyraHero } from "./Veyra";
import { VoltReel } from "./Volt";

/**
 * PERPLEX Studio launch Reel, v2 (9:16, IG / TikTok / Facebook).
 * Idea: you text the studio like you'd text a designer, and a finished world answers. Every reply is a
 * real piece the studio made, played from its own source at full resolution. Then all of it collapses
 * into one circle, and the circle becomes the world: PERPLEX THE WORLD.
 * Grid: 150 BPM trap, one beat = 12 frames, one bar = 4 beats. 101 beats, 40.4 s. Every seam is on a bar line.
 *
 *   0-8    intro    2 bars. "PERPLEX STUDIO · FREE / Give your AI agent a design studio." An agent prompt types
 *                  "/perplex-studio 3D film for my bike repair van.", Enter at 4, then the agent's steps tick through to Done.
 *   7.5             the gap
 *   8      DROP 1   CRASH ZOOM into the Enter key; the Spokewell street grows out of it
 *   each world      the agent's answer sits where the ask was ("MADE BY THE AGENT / Launch film · radio"), then the next ask types
 *   16     IRIS Halo.  24 WHIP up: Volt.  32 IRIS Linden.   (8 bars, 2 per world)
 *   40     IRIS Sandlark.  48 WHIP left: Ninth Room.        (4 bars, the busiest drums)
 *   56     BREAK    CUT to Ferro: drums and 808 out; 60-64 the build; 63.5 the gap
 *   64     DROP 2   IRIS Halden.  68 WHIP left: Veyra
 *   72     PULL     Veyra is one tile of a wall of everything; the camera pulls back. 77: "Every piece you just saw was made by an AI agent."
 *   80              the drums leave, a roll climbs.  83.5 dead stop
 *   84     HIT      the wall collapses into one circle.  85 RACK FOCUS: the wall dissolves and the circle is the rim of
 *                  the site's drawn Earth (showcase/earth/drawn.html), its design guides being dragged out
 *   86+             PERPLEX THE WORLD / World-class design, for everyone. / The free design skill for AI agents.  92: Free · perplextheworld.com
 *                  under the card the Earth is drawn, sped up and settling: 85-88.7 grid and the lime pen tracing the coast,
 *                  88.7-92.3 hatching, 92-96 ink bleeds in with ripples, 96-101 the inked engraving holds (never clears)
 */
const B = 12;
const b = (beats: number) => Math.round(beats * B);
export const PERPLEX_REEL_FRAMES = b(101);

const W = 1080;
const H = 1920;
const FAMILY = "Archivo, sans-serif";
const PAPER = "#F5F4EF";
const INK = "#0B0B0B";
const VOLT = "#D4FF3A";

const Font: React.FC = () => {
  const [h] = useState(() => delayRender("Archivo"));
  useEffect(() => {
    document.fonts.load('700 40px "Archivo"').finally(() => continueRender(h));
  }, [h]);
  return <style>{`@font-face { font-family: Archivo; src: url('${staticFile("showcase/earth/archivo.woff2")}') format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; }`}</style>;
};

// ─────────────────────────────────────────────── the pieces

type Fit = "full" | "portrait" | "wide";
type Piece = { name: string; el: React.ReactNode; from: number; fit: Fit; bg: string };
const P = {
  spokewell: { name: "spokewell", el: <SpokewellReel muted />, from: 3.4, fit: "full", bg: "#964634" },
  halo: { name: "halo", el: <HaloReel muted />, from: 4.6, fit: "full", bg: "#1a0d24" },
  volt: { name: "volt", el: <VoltReel muted />, from: 5.6, fit: "full", bg: "#0a0a0a" },
  linden: { name: "linden", el: <LindenReel muted />, from: 3.3, fit: "full", bg: "#f2d9c4" },
  sandlark: { name: "sandlark", el: <SandlarkReel muted />, from: 8.0, fit: "full", bg: "#2f7fd0" },
  ninth: { name: "ninth", el: <NinthRoomTeaser muted />, from: 6.0, fit: "full", bg: "#d93a2b" },
  ferro: { name: "ferro", el: <FerroPreview muted />, from: 8.0, fit: "portrait", bg: "#2b3cff" },
  halden: { name: "halden", el: <HaldenFilm muted />, from: 0.5, fit: "wide", bg: "#1b1b1c" },
  veyra: { name: "veyra", el: <VeyraHero />, from: 1.4, fit: "portrait", bg: "#e9e6dc" },
} satisfies Record<string, Piece>;

/** A piece at its own size, framed for a tall screen, playing from `from` seconds of its own film when the slot opens. */
const Slot: React.FC<{ piece: Piece; start: number; len: number; style?: React.CSSProperties }> = ({ piece, start, len, style }) => {
  const inner = <Sequence from={-Math.round(piece.from * 30)}>{piece.el}</Sequence>;
  let body: React.ReactNode = inner;
  if (piece.fit === "portrait") {
    // Ferro is 886 wide, the print pieces 1080 x 1350: centred on their own ground
    const w = piece.name === "ferro" ? 886 : 1080;
    const h = piece.name === "ferro" ? 1920 : 1350;
    body = <div style={{ position: "absolute", left: (W - w) / 2, top: (H - h) / 2, width: w, height: h, overflow: "hidden" }}>{inner}</div>;
  }
  if (piece.fit === "wide") {
    // a 16:9 film as a big screen turned toward you in its own dark room
    const s = 1180 / 1920;
    body = (
      <div style={{ position: "absolute", left: -50, top: 600, width: 1180, height: 1080 * s, borderRadius: 26, overflow: "hidden", transform: "perspective(1800px) rotateY(-18deg) rotateX(4deg)", boxShadow: "0 60px 140px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.1)" }}>
        <div style={{ position: "absolute", width: 1920, height: 1080, transform: `scale(${s})`, transformOrigin: "0 0" }}>{inner}</div>
      </div>
    );
  }
  return (
    <Sequence from={start} durationInFrames={len} layout="none">
      <AbsoluteFill style={{ background: piece.bg, overflow: "hidden", ...style }}>{body}</AbsoluteFill>
    </Sequence>
  );
};

// ─────────────────────────────────────────────── the texts

const MONO = '"IBM Plex Mono", ui-monospace, monospace';

/**
 * An ask to the agent, the way PERPLEX is really used: the skill's command, a plain request, then Enter.
 * A generic agent prompt (no product's logo), in the studio's own type.
 */
const promptBox = (size: number, lines: number) => {
  const pad = size * 0.45;
  const key = size * 1.6;
  const h = 2 * pad + size * 0.5 * 1.3 + size * 0.15 + size * 1.08 * lines + 4;
  return { pad, key, h };
};
/** Where the Enter key sits for a prompt whose right edge is `right` and bottom is `bottom`. */
const keyAt = (size: number, lines: number, right: number, bottom: number) => {
  const { pad, key, h } = promptBox(size, lines);
  return { x: right - pad - 2 - key / 2, y: bottom - h / 2 };
};
const Prompt: React.FC<{ text: string; chars: number; size: number; press: number; t: number; style?: React.CSSProperties }> = ({ text, chars, size, press, t, style }) => {
  const { pad, key } = promptBox(size, text.split("\n").length);
  const typing = chars < text.length;
  return (
    <div style={{ position: "absolute", display: "flex", alignItems: "center", gap: pad, padding: pad, background: "#141414", border: "2px solid rgba(245,244,239,0.14)", borderRadius: size * 0.5, boxShadow: "0 30px 80px rgba(0,0,0,0.5)", boxSizing: "border-box", ...style }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: size * 0.15, minWidth: 0 }}>
        <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: size * 0.5, lineHeight: 1.3, color: VOLT }}>&gt; /perplex-studio</div>
        <div style={{ position: "relative", fontFamily: FAMILY, fontWeight: 650, fontSize: size, lineHeight: 1.08, letterSpacing: "-0.02em", color: PAPER, whiteSpace: "pre" }}>
          {/* the full line holds the box's size while it types */}
          <span style={{ visibility: "hidden" }}>{text}</span>
          <span style={{ position: "absolute", left: 0, top: 0 }}>
            {text.slice(0, chars)}
            <span style={{ display: "inline-block", width: size * 0.08, height: size * 0.9, marginLeft: size * 0.06, verticalAlign: "-0.12em", background: VOLT, opacity: typing || Math.floor(t / 15) % 2 === 0 ? 1 : 0 }} />
          </span>
        </div>
      </div>
      <div style={{ width: key, height: key, flex: "none", borderRadius: size * 0.36, background: VOLT, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 - 0.14 * press})` }}>
        <svg width={key * 0.5} height={key * 0.5} viewBox="0 0 24 24">
          <path d="M19 5v7a3 3 0 0 1-3 3H6M10 10.5L5 15l5 4.5" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
};

/** The agent's answer, in the same place the ask was: what it made. */
const Done: React.FC<{ label: string; style?: React.CSSProperties }> = ({ label, style }) => (
  <div style={{ position: "absolute", display: "flex", alignItems: "center", gap: 24, padding: "24px 34px 24px 24px", background: "#141414", border: "2px solid rgba(245,244,239,0.14)", borderRadius: 30, boxShadow: "0 30px 80px rgba(0,0,0,0.5)", ...style }}>
    <div style={{ width: 64, height: 64, borderRadius: 32, background: VOLT, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
      <svg width={34} height={34} viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>
    <div>
      <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 22, letterSpacing: "0.12em", color: VOLT }}>MADE BY THE AGENT</div>
      <div style={{ fontFamily: FAMILY, fontWeight: 650, fontSize: 42, letterSpacing: "-0.015em", color: PAPER, whiteSpace: "nowrap", marginTop: 4 }}>{label}</div>
    </div>
  </div>
);

type Text = { text: string; enter: number; send: number; type?: boolean; whip?: "x" | "y" };
const TEXTS: Text[] = [
  { text: "Launch film for my radio", enter: b(11.5), send: b(16), type: true },
  { text: "Reel for my run club", enter: b(19.5), send: b(24), type: true, whip: "y" },
  { text: "A Reel that sells my house", enter: b(27.5), send: b(32), type: true },
  { text: "Ad for kite festival tickets", enter: b(35.5), send: b(40), type: true },
  { text: "Poster for a gallery show", enter: b(44), send: b(48), type: true, whip: "x" },
  { text: "App Store preview video", enter: b(52), send: b(56), type: true },
  { text: "3D product film for a synth", enter: b(59.5), send: b(64), type: true },
];
const SIZE = 50;
const BAR = { left: 60, right: 1020, bottom: 1478 };

// what each world is, said by the agent where the ask was, until the next ask comes in
const DONE: { from: number; to: number; label: string }[] = [];

const Thread: React.FC<{ t: number }> = ({ t }) => {
  return (
    <>
      {DONE.map((d, i) => {
        if (t < d.from || t >= d.to) return null;
        const inP = ramp(t, d.from + 4, 8, EASE.arriveHard);
        const outP = ramp(t, d.to - 5, 5, EASE.exit);
        return <Done key={`d${i}`} label={d.label} style={{ left: BAR.left, bottom: H - BAR.bottom, opacity: inP * (1 - outP), transform: `translateY(${((1 - inP) * 40 + outP * 20).toFixed(1)}px)` }} />;
      })}
      {TEXTS.map((m, i) => {
        if (t < m.enter - 2 || t >= m.send + 9) return null;
        const inP = ramp(t, m.enter, 9, EASE.arriveHard);
        const chars = m.type ? Math.floor(m.text.length * ramp(t, m.enter + 4, Math.min(30, m.send - m.enter - 12), EASE.linear)) : m.text.length;
        const press = t < m.send - 4 ? 0 : t < m.send ? ramp(t, m.send - 4, 3, EASE.arriveHard) : 1 - ramp(t, m.send, 4, EASE.arrive);
        // after send the text accelerates up and away with the seam (the transition is the exit)
        // on a whip seam the bubble is part of the frame: it leaves with the world, same move, same curve
        const w = m.whip;
        const out = w ? 0 : ramp(t, m.send, 9, EASE.exit);
        const wp = w ? ramp(t, m.send - 4.5, 9, EASE.quintInOut) : 0;
        const wx = w === "x" ? -wp * W : 0;
        const wy = w === "y" ? -wp * H : 0;
        return (
          <Prompt key={i} t={t} text={m.text} chars={chars} size={SIZE} press={press} style={{ left: BAR.left, width: BAR.right - BAR.left, bottom: H - BAR.bottom, transform: `translate(${wx.toFixed(1)}px, ${((1 - inP) * 46 - out * 260 + wy).toFixed(1)}px)`, opacity: Math.min(inP * 1.6, 1) * (1 - out) }} />
        );
      })}
    </>
  );
};

// ─────────────────────────────────────────────── the wall

const TILE_W = 300;
const TILE_H = 533;
const GAPW = 14;
const COLS = 4;
const ROWS = 5;
type Tile = { src: string; at: number; crop?: string };
const TILES: Tile[] = [
  { src: "spokewell-reel", at: 8 }, { src: "worlds/tall-1", at: 0 }, { src: "halo-reel", at: 11 }, { src: "tessel-launch", at: 9, crop: "40% 50%" },
  { src: "sandlark-reel", at: 13 }, { src: "linden-reel", at: 18 }, { src: "worlds/tall-4", at: 0 }, { src: "volt-reel", at: 15 },
  { src: "halden-film", at: 11, crop: "72% 50%" }, { src: "ferro-preview", at: 15 }, { src: "oro-poster", at: 1.6 }, { src: "ninth-room-teaser", at: 8.5 },
  { src: "worlds/tall-6", at: 0 }, { src: "veyra-01-hero", at: 3 }, { src: "pelloway-explainer", at: 20, crop: "50% 50%" }, { src: "worlds/tall-3", at: 0 },
  { src: "orrolo-shop", at: 4, crop: "30% 50%" }, { src: "ninth-room-01", at: 1 }, { src: "worlds/tall-5", at: 0 }, { src: "ledgerly-trailer", at: 6, crop: "50% 50%" },
];
const FIRST = 13; // the tile the camera starts on: Veyra, the piece you were just watching, so the wall reads as more of the same
const tileX = (i: number) => (i % COLS) * (TILE_W + GAPW);
const tileY = (i: number) => Math.floor(i / COLS) * (TILE_H + GAPW);
const WALL_W = COLS * TILE_W + (COLS - 1) * GAPW;
const WALL_H = ROWS * TILE_H + (ROWS - 1) * GAPW;

const Wall: React.FC<{ start: number }> = ({ start }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: WALL_W, height: WALL_H }}>
    {TILES.map((tl, i) => (
      <div key={i} style={{ position: "absolute", left: tileX(i), top: tileY(i), width: TILE_W, height: TILE_H, overflow: "hidden", borderRadius: 10, background: "#151515" }}>
        <Sequence from={start - Math.round(tl.at * 30)} layout="none">
          <OffthreadVideo src={staticFile(`showcase/perplex-reel/media/${tl.src}.mp4`)} muted style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: tl.crop ?? "50% 50%" }} />
        </Sequence>
      </div>
    ))}
  </div>
);

// ─────────────────────────────────────────────── the film

const big = (size: number): React.CSSProperties => ({ fontFamily: FAMILY, fontWeight: 800, fontStretch: "100%", fontSize: size, lineHeight: 0.92, letterSpacing: "-0.035em", textTransform: "uppercase", whiteSpace: "nowrap" });

// beats where each world takes over
// every seam sits on a bar line (4 beats) and every section on a 4- or 8-bar phrase, so picture and score turn together
const T = { spokewell: b(8), halo: b(16), volt: b(24), linden: b(32), sandlark: b(40), ninth: b(48), ferro: b(56), halden: b(64), veyra: b(68), lamp: b(72), pull: b(72), still: b(83.5), hit: b(84), earth: b(85), end: b(101) };
const CIRCLE = { x: 540, y: 660, r: 300 };
DONE.push(
  { from: T.spokewell, to: b(11.5), label: "3D film · bike repair van" },
  { from: T.halo, to: b(19.5), label: "Launch film · radio" },
  { from: T.volt, to: b(27.5), label: "Instagram Reel · run club" },
  { from: T.linden, to: b(35.5), label: "Property Reel · house sale" },
  { from: T.sandlark, to: b(44), label: "Ticket ad · kite festival" },
  { from: T.ninth, to: b(52), label: "Animated poster · gallery" },
  { from: T.ferro, to: b(59.5), label: "App Store preview · fitness" },
  { from: T.halden, to: T.veyra - 5, label: "3D product film · synth" },
  { from: T.veyra, to: T.lamp - 2, label: "Instagram carousel · skincare" },
);

export const PerplexReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();

  // hook: crash into the send button
  const hookSize = 64;
  const HOOK = { left: 90, right: 990, top: 930, text: "3D film for my\nbike repair van." };
  const hookH = promptBox(hookSize, 2).h;
  const hookBtn = keyAt(hookSize, 2, HOOK.right, HOOK.top + hookH);
  const hookChars = Math.floor(HOOK.text.length * ramp(t, b(0.6), b(3.2), EASE.linear));
  const hookPress = t < b(4) ? 0 : t < b(4) + 3 ? ramp(t, b(4), 3, EASE.arriveHard) : 1 - ramp(t, b(4) + 3, 4, EASE.arrive);
  const STEPS: [number, string][] = [[b(4.5), "Planning the shots"], [b(5.4), "Building the 3D street"], [b(6.3), "Scoring the music"], [b(7.2), "Done"]];
  const step = [...STEPS].reverse().find(([at]) => t >= at);
  const crash = crashZoom(t, T.spokewell, 9);
  const hookShake = shake(t, T.spokewell, 16, 1.8);

  // the iris that grows each world out of the send button that asked for it
  const irisFrom = (cut: number, x: number, y: number, dur = 10) => {
    const p = ramp(t, cut, dur, EASE.arriveHard);
    const far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 4;
    return t < cut + dur ? { clipPath: `circle(${(far * p).toFixed(1)}px at ${x}px ${y}px)` } : {};
  };
  const btn = keyAt(SIZE, 1, BAR.right, BAR.bottom);

  // the pull back over the wall: start with the Oro tile filling the frame
  const fill = W / TILE_W;
  const pull = ramp(t, T.pull, b(6.5), EASE.quintInOut);
  const scale = Math.exp(Math.log(fill * 1.003) + (Math.log(0.78) - Math.log(fill * 1.003)) * pull);
  const cx = tileX(FIRST) + TILE_W / 2 + (WALL_W / 2 - (tileX(FIRST) + TILE_W / 2)) * pull;
  const cy = tileY(FIRST) + TILE_H / 2 + (WALL_H / 2 - (tileY(FIRST) + TILE_H / 2)) * pull;
  // the collapse: the wall shrinks into the circle, landing on the hit
  const fold = ramp(t, T.hit - 7, 7, EASE.exit);
  const wallScale = scale * (1 - fold * 0.3); // the wall still covers the circle when it lands
  const far = Math.hypot(540, 1300) + 10;
  const ring = far + (CIRCLE.r - far) * fold;
  const hitShake = shake(t, T.hit, 14, 1.8);
  const rack = rackFocus(t, T.earth, { peak: 12, half: 7 });

  // whip: both worlds travel together across the cut, the outgoing one thrown off, the next riding in behind it
  const WHIP = 9;
  const whipPos = (cut: number, axis: "x" | "y", side: "out" | "in") => (tt: number) => {
    const p = ramp(tt, cut - WHIP / 2, WHIP, EASE.quintInOut);
    const d = (axis === "x" ? W : H) * (side === "out" ? -p : 1 - p);
    return axis === "x" ? { x: d, y: 0 } : { x: 0, y: d };
  };
  const at = (fn: (tt: number) => { x: number; y: number }) => {
    const q = fn(t);
    return `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
  };
  const blurBox: React.CSSProperties = { position: "absolute", inset: 0 };

  const endIn = T.earth + 8;
  // the drawing's clock (seconds into docs/globe.js's cycle): from the guides at the rack focus, fast, then easing
  // into the inked engraving's hold, so the last frame is the finished drawing
  const drawn = (f: number) => 0.5 + 9.1 * (1 - (1 - Math.min(1, Math.max(0, (f - T.earth) / (T.end - 1 - T.earth)))) ** 1.6);
  const wallGone = ramp(t, T.earth - 3, 8, EASE.linear); // under the rack's peak blur
  const fall = waterfall(t, endIn, ["anchor", "normal", "normal"], { gap: 4 });

  return (
    <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
      <Font />

      {/* 0-2 the first text, on black */}
      {t < T.spokewell ? (
        <AbsoluteFill style={{ transform: `scale(${crash})`, transformOrigin: `${hookBtn.x}px ${hookBtn.y}px`, filter: t > T.spokewell - 6 ? `blur(${(crash - 1) * 3}px)` : undefined }}>
          <div style={{ position: "absolute", left: HOOK.left, top: 450, fontFamily: MONO, fontWeight: 500, fontSize: 28, letterSpacing: "0.16em", color: VOLT }}>PERPLEX STUDIO · FREE</div>
          <div style={{ position: "absolute", left: HOOK.left, top: 504, fontFamily: FAMILY, fontWeight: 800, fontSize: 84, lineHeight: 0.98, letterSpacing: "-0.035em", color: PAPER, whiteSpace: "pre" }}>{"Give your AI agent\na design studio."}</div>
          <Prompt t={t} text={HOOK.text} chars={hookChars} size={hookSize} press={hookPress} style={{ left: HOOK.left, width: HOOK.right - HOOK.left, top: HOOK.top }} />
          {/* the agent at work, one step at a time */}
          {step ? (
            <div style={{ position: "absolute", left: HOOK.left + 8, top: HOOK.top + hookH + 44, display: "flex", alignItems: "center", gap: 18, fontFamily: MONO, fontWeight: 500, fontSize: 32, color: step[1] === "Done" ? VOLT : "rgba(245,244,239,0.72)" }}>
              {step[1] === "Done" ? <span style={{ color: VOLT }}>{"✓"}</span> : <span style={{ width: 26, height: 26, borderRadius: 13, border: "4px solid rgba(212,255,58,0.25)", borderTopColor: VOLT, boxSizing: "border-box", transform: `rotate(${t * 24}deg)` }} />}
              <span>{step[1]}</span>
            </div>
          ) : null}
        </AbsoluteFill>
      ) : null}

      {/* 6-13 Spokewell grows out of the lime button */}
      <Slot piece={P.spokewell} start={T.spokewell} len={T.halo - T.spokewell + 10} style={{ ...irisFrom(T.spokewell, hookBtn.x, hookBtn.y, 9), transform: `translate(${hookShake.x}px, ${hookShake.y}px)` }} />
      {/* 13-20 Halo out of the next text's button, then thrown upward */}
      <SpeedBlur id="w-halo" pos={whipPos(T.volt, "y", "out")} gain={0.12} max={40} style={blurBox}>
        <Slot piece={P.halo} start={T.halo} len={T.volt - T.halo + WHIP} style={{ ...irisFrom(T.halo, btn.x, btn.y), transform: at(whipPos(T.volt, "y", "out")) }} />
      </SpeedBlur>
      {/* 20-27 Volt rides in under the same move */}
      <SpeedBlur id="w-volt" pos={whipPos(T.volt, "y", "in")} gain={0.12} max={40} style={blurBox}>
        <Slot piece={P.volt} start={T.volt - WHIP} len={T.linden - T.volt + WHIP + 10} style={{ transform: at(whipPos(T.volt, "y", "in")) }} />
      </SpeedBlur>
      <Slot piece={P.linden} start={T.linden} len={T.sandlark - T.linden + 9} style={irisFrom(T.linden, btn.x, btn.y, 9)} />
      <SpeedBlur id="w-sand" pos={whipPos(T.ninth, "x", "out")} gain={0.12} max={40} style={blurBox}>
        <Slot piece={P.sandlark} start={T.sandlark} len={T.ninth - T.sandlark + WHIP} style={{ ...irisFrom(T.sandlark, btn.x, btn.y, 9), transform: at(whipPos(T.ninth, "x", "out")) }} />
      </SpeedBlur>
      <SpeedBlur id="w-ninth" pos={whipPos(T.ninth, "x", "in")} gain={0.12} max={40} style={blurBox}>
        <Slot piece={P.ninth} start={T.ninth - WHIP} len={T.ferro - T.ninth + WHIP} style={{ transform: at(whipPos(T.ninth, "x", "in")) }} />
      </SpeedBlur>
      <Slot piece={P.ferro} start={T.ferro} len={T.halden - T.ferro + 10} />
      <SpeedBlur id="w-halden" pos={whipPos(T.veyra, "x", "out")} gain={0.12} max={40} style={blurBox}>
        <Slot piece={P.halden} start={T.halden} len={T.veyra - T.halden + WHIP} style={{ ...irisFrom(T.halden, btn.x, btn.y, 9), transform: at(whipPos(T.veyra, "x", "out")) }} />
      </SpeedBlur>
      <SpeedBlur id="w-veyra" pos={whipPos(T.veyra, "x", "in")} gain={0.12} max={40} style={blurBox}>
        <Slot piece={P.veyra} start={T.veyra - WHIP} len={T.lamp - T.veyra + WHIP} style={{ transform: at(whipPos(T.veyra, "x", "in")) }} />
      </SpeedBlur>

      {/* the drawn Earth, under the wall from just before the rack focus, so the dissolve has it ready */}
      {t >= T.earth - 4 ? (
        <AbsoluteFill style={{ background: INK, filter: rack.blur > 0.3 ? `blur(${rack.blur}px)` : undefined, transform: `scale(${rack.scale})`, transformOrigin: `${CIRCLE.x}px ${CIRCLE.y}px` }}>
          <Stage3D src="showcase/earth/drawn.html" query={`spot=${(CIRCLE.x / W).toFixed(4)},${(CIRCLE.y / H).toFixed(4)},${(CIRCLE.r / W).toFixed(4)}&ink=0`} at={(s) => drawn(s * 30)} />
        </AbsoluteFill>
      ) : null}

      {/* 57-64 the wall of everything, then the circle */}
      {t >= T.lamp && t < T.earth + 5 ? (
        <AbsoluteFill style={{ background: INK, opacity: 1 - wallGone, transform: `translate(${hitShake.x}px, ${hitShake.y}px)` }}>
          <AbsoluteFill style={{ clipPath: `circle(${ring.toFixed(1)}px at ${CIRCLE.x}px ${CIRCLE.y}px)`, filter: rack.blur > 0.3 ? `blur(${rack.blur}px)` : undefined }}>
            <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${CIRCLE.x}px, ${960 + (CIRCLE.y - 960) * fold}px) scale(${wallScale}) translate(${-cx}px, ${-cy}px)` }}>
              <Wall start={T.lamp} />
            </div>
          </AbsoluteFill>
          <div style={{ position: "absolute", left: 0, right: 0, top: 1330, display: "flex", justifyContent: "center", opacity: inkUp(t, b(77), 8) * (1 - ramp(t, T.hit - 7, 5, EASE.exit)) }}>
            <div style={{ padding: "30px 44px", borderRadius: 30, background: INK, color: PAPER, fontFamily: FAMILY, fontWeight: 750, fontSize: 52, lineHeight: 1.08, letterSpacing: "-0.02em", textAlign: "center", whiteSpace: "pre" }}>{"Every piece you just saw\nwas made by an AI agent."}</div>
          </div>
        </AbsoluteFill>
      ) : null}

      {/* 64-75 the circle becomes the world */}
      {t >= T.earth ? (
        <AbsoluteFill>
          <div style={{ position: "absolute", left: 0, right: 0, top: 210, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 32, letterSpacing: "0.3em", paddingLeft: "0.3em", color: PAPER, ...blurIn(t, T.earth + 2, 8, 10) }}>PERPLEX THE WORLD</div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 1040, display: "flex", flexDirection: "column", alignItems: "center", color: PAPER }}>
            {["World-class", "design, for", "everyone."].map((l, i) => (
              <div key={l} style={{ ...big(108), visibility: fall[i].visible ? "visible" : "hidden", transform: `translateY(${fall[i].y}px)` }}>{l}</div>
            ))}
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 1362, textAlign: "center", fontFamily: FAMILY, fontWeight: 600, fontSize: 44, letterSpacing: "-0.01em", color: PAPER, opacity: 0.88 * inkUp(t, b(90), 8) }}>The free design skill for AI agents.</div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 1440, textAlign: "center", opacity: inkUp(t, b(92), 6) }}>
            <span style={{ display: "inline-block", padding: "24px 46px", borderRadius: 60, background: VOLT, color: INK, fontFamily: FAMILY, fontWeight: 700, fontSize: 42, letterSpacing: "-0.01em" }}>Free · perplextheworld.com</span>
          </div>
        </AbsoluteFill>
      ) : null}

      <Thread t={t} />
      {muted ? null : <Audio src={staticFile("showcase/perplex-reel/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};
