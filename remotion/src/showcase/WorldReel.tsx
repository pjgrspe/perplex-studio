import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, Sequence, staticFile } from "remotion";
import { blurIn, EASE, inkUp, ramp, useTime, waterfall } from "../studio/motion";
import { Stage3D } from "../studio/Stage3D";
import { CIRCLE_FRAMES, OneCircle, RIPPLE, WORLD_FRAMES } from "./OneCircle";

/**
 * PERPLEX Studio's own launch Reel (9:16), made with the studio. Posts on IG, TikTok and Facebook.
 * Idea: the site's opening, told to camera. Earth first, then every world we made grows out of the
 * same circle, each named as it lands, then our mark and the promise.
 * Grid: 120 BPM, one beat = 15 frames. Earth for 6 beats, each world 3 beats.
 *
 *   0      Earth turning. "Every world you're about to see was made by one studio."
 *   6      first world grows out of the Earth; a label names each one as it lands
 *   27     our mark; 28.7 it settles: "World-class design, for everyone."  30 end button.
 */
const EARTH = 90;
export const WORLD_REEL_FRAMES = EARTH + CIRCLE_FRAMES;
const FAMILY = "Archivo, sans-serif";
const C = { x: 540, y: 672, r: 356.4 };
const LABELS: [string, string, string][] = [
  ["A website", "for a lamp shop.", "#fff3df"],
  ["A Reel", "for a running club.", "#ffffff"],
  ["A 3D listing", "for a house.", "#fbf3e6"],
  ["Art direction", "for a gallery.", "#121212"],
  ["A Reel", "for a bike repair van.", "#12352a"],
  ["A poster", "for a bakery.", "#1f4f9f"],
  ["A launch film", "for a radio.", "#fff0e0"],
];

const Font: React.FC = () => {
  const [h] = useState(() => delayRender("Archivo"));
  useEffect(() => {
    document.fonts.load('800 40px "Archivo"').finally(() => continueRender(h));
  }, [h]);
  return <style>{`@font-face { font-family: Archivo; src: url('${staticFile("showcase/earth/archivo.woff2")}') format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; }`}</style>;
};

const big = (size: number): React.CSSProperties => ({ fontFamily: FAMILY, fontWeight: 800, fontStretch: "100%", fontSize: size, lineHeight: 0.92, letterSpacing: "-0.035em", textTransform: "uppercase", whiteSpace: "nowrap" });

const Words: React.FC<{ t: number; from: number; to: number; lines: string[]; color: string; size?: number; top?: number }> = ({ t, from, to, lines, color, size = 92, top = 1210 }) => {
  if (t < Math.max(0, from) || t >= to) return null;
  const fall = waterfall(t, from, lines.map((_, i) => (i ? "normal" : "anchor")), { gap: 4 });
  const out = ramp(t, to - 5, 5, EASE.exitSoft);
  return (
    <div style={{ position: "absolute", left: 86, top, color, opacity: 1 - out }}>
      {lines.map((l, i) => (
        <div key={l} style={{ ...big(size), visibility: fall[i].visible ? "visible" : "hidden", transform: `translateY(${fall[i].y}px)` }}>{l}</div>
      ))}
    </div>
  );
};

export const WorldReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();
  const u = t - EARTH;
  const world = Math.floor(u / WORLD_FRAMES);
  const land = (i: number) => EARTH + i * WORLD_FRAMES + Math.round(RIPPLE * 0.55);
  // Earth stays underneath while the first world grows out of it
  const grow = u < RIPPLE ? Math.max(0, u / RIPPLE) : 1;
  const p = grow < 0.5 ? 4 * grow ** 3 : 1 - (-2 * grow + 2) ** 3 / 2;
  const far = Math.hypot(540, 1920 - C.y) + 4;
  const mark = EARTH + 7 * WORLD_FRAMES;
  const settled = mark + 30;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Font />
      {t < EARTH + RIPPLE ? <Stage3D src="showcase/earth/earth.html" query="spot=0.5,0.35,0.33" at={(s) => s} /> : null}
      <Sequence from={EARTH}>
        <AbsoluteFill style={u < RIPPLE ? { clipPath: `circle(${(far * p).toFixed(1)}px at ${C.x}px ${C.y}px)` } : undefined}>
          <OneCircle />
        </AbsoluteFill>
      </Sequence>
      <div style={{ position: "absolute", left: 90, top: 250, fontFamily: FAMILY, fontWeight: 800, fontSize: 30, letterSpacing: "0.18em", color: world >= 0 && world < 7 ? LABELS[world][2] : "#f5f4ef", opacity: 1 }}>
        PERPLEX THE WORLD
      </div>
      <Words t={t} from={-30} to={EARTH + 4} lines={["Every world", "you're about", "to see was", "made by", "one studio."]} color="#f5f4ef" size={96} />
      {LABELS.map(([a, b2, color], i) => (
        <Words key={i} t={t} from={land(i)} to={EARTH + (i + 1) * WORLD_FRAMES + Math.round(RIPPLE * 0.5)} lines={[a, b2]} color={color} size={78} />
      ))}
      {t >= settled ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1060, textAlign: "center", color: "#f5f4ef" }}>
          <div style={{ ...big(84), ...blurIn(t, settled, 10, 14) }}>
            World-class design,
            <br />
            for everyone.
          </div>
          <div style={{ fontFamily: FAMILY, fontWeight: 600, fontSize: 44, marginTop: 44, opacity: inkUp(t, settled + 14, 10) }}>Your own design studio, inside your AI agent.</div>
          <div style={{ display: "inline-block", marginTop: 52, padding: "26px 52px", borderRadius: 60, background: "#d4ff3a", color: "#0b0b0b", fontFamily: FAMILY, fontWeight: 700, fontSize: 44, opacity: ramp(t, settled + 26, 10) }}>
            Free · link in bio
          </div>
        </div>
      ) : null}
      {muted ? null : <Audio src={staticFile("showcase/earth/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};
