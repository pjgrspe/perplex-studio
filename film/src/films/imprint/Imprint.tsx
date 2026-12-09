/*
 * IMPRINT — Reel, 9:16, 16 s, PERPLEX Clothing Co.
 *
 * Idea: the print is the one thing that never moves. The world around the shirt changes
 * (an alley, a step, a wall); the PERPLEX lettering stays in the same place on screen,
 * so each cut is a match cut on the print. The shirt's own line carries the words:
 * MAKE YOUR MARK, DEFINE YOUR PATH. Awareness only: no offer, no date.
 *
 * Real product, generated worlds: the three stills were made in Gemini from the real tee,
 * the two moving shots in Flow (Veo) from still 1; the print was checked against the shirt.
 *
 * 90 BPM, 20 frames a beat, 80 frames a bar. Six bars, every seam on a bar line.
 *  bar 1   0- 80  S1 close on the used spray cans beside the folded shirt, slow push.   eyebrow
 *  bar 2  80-160  S2 the whole shirt on the step: cut wider on the downbeat.          MAKE YOUR MARK,
 *  bar 3 160-240  S3 fence at dusk. Match cut: lettering in the same place.         DEFINE YOUR PATH.
 *  bar 4 240-320  S4 wall, taped like a poster. Match cut on the lettering.          "IMPRINT" WHITE TEE
 *  bar 5 320-400  S5 Flow clip of the fence, the whole print edge to edge, rain; settles on the logo.
 *  bar 6 400-480  End. Match cut: the shirt's logo lifts off into the end card.      PERPLEX THE WORLD
 */
import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "@perplex/frames";
import { EASE, ramp } from "../../studio/motion";

export const IMPRINT = { fps: 30, width: 1080, height: 1920, bar: 80, duration: 480 };
const W = 1080;
const H = 1920;
const BAR = 80;
const f = (name: string) => staticFile(`films/imprint/${name}`);

const INK = "#0d0d0d";
const PAPER = "#f6f6f3";
const BLUE = "#114a7d"; // the print's ink, measured from the real shirt

// where the lettering sits on screen in every still shot
const ANCHOR = { x: 540, y: 600 };

const FontFace: React.FC = () => {
  const [handle] = useState(() => delayRender("Archivo"));
  useEffect(() => {
    document.fonts.load('800 100px "Archivo"').then(() => document.fonts.load('600 40px "Archivo"')).then(() => continueRender(handle));
  }, [handle]);
  return <style>{`@font-face { font-family: "Archivo"; src: url(${f("archivo.woff2")}) format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; }`}</style>;
};

/**
 * A picture placed so that source point (sx, sy) lands on screen point (ax, ay) at scale s,
 * then clamped so the picture always covers the frame (no edge ever shows).
 */
function place(src: { w: number; h: number }, s: number, sx: number, sy: number, ax: number, ay: number) {
  const w = src.w * s;
  const h = src.h * s;
  const x = Math.min(0, Math.max(W - w, ax - sx * s));
  const y = Math.min(0, Math.max(H - h, ay - sy * s));
  return { left: x, top: y, width: w, height: h };
}

const Still: React.FC<{ file: string; s: number; sx: number; sy: number; rotate?: number; ax?: number; ay?: number }> = ({ file, s, sx, sy, rotate = 0, ax = ANCHOR.x, ay = ANCHOR.y }) => {
  const p = place({ w: 1817, h: 2272 }, s, sx, sy, ax, ay);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
      <Img
        src={f(file)}
        style={{ position: "absolute", ...p, transformOrigin: `${ax - p.left}px ${ay - p.top}px`, transform: `rotate(${rotate}deg)` }}
      />
    </AbsoluteFill>
  );
};

const Clip: React.FC<{ file: string; s: number; sx: number; sy: number; ax: number; ay: number }> = ({ file, s, sx, sy, ax, ay }) => {
  const p = place({ w: 1920, h: 1080 }, s, sx, sy, ax, ay);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
      <OffthreadVideo src={f(file)} muted style={{ position: "absolute", ...p }} />
    </AbsoluteFill>
  );
};

const type = (size: number, weight = 800, stretch = 100): React.CSSProperties => ({
  fontFamily: "Archivo",
  fontWeight: weight,
  fontStretch: `${stretch}%`,
  fontSize: size,
  lineHeight: 0.92,
  letterSpacing: "-0.02em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
});

/** A line that lands on a beat: a short rise from a hard mask, nothing else. */
const Line: React.FC<{ t: number; at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, at, children, style }) => {
  const p = ramp(t, at, 9, EASE.arrive);
  return (
    <div style={{ overflow: "hidden", paddingBottom: "0.08em" }}>
      <div style={{ transform: `translateY(${(1 - p) * 105}%)`, ...style }}>{children}</div>
    </div>
  );
};

const BottomScrim: React.FC<{ from?: number; strength?: number }> = ({ from = 1180, strength = 0.62 }) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      top: from,
      bottom: 0,
      background: `linear-gradient(180deg, rgba(10,10,10,0) 0%, rgba(10,10,10,${strength * 0.7}) 45%, rgba(10,10,10,${strength}) 100%)`,
    }}
  />
);

// ─────────────────────────────────────────────── scenes (t is frames inside the scene)

const S1: React.FC<{ t: number }> = ({ t }) => {
  // close on the used spray cans beside the folded shirt: the tools of the mark
  const s = 2.0 * Math.exp(0.06 * ramp(t, 0, BAR, EASE.linear));
  return (
    <>
      <Still file="scene-2-step.jpeg" s={s} sx={1420} sy={690} ax={560} ay={980} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 520, background: "linear-gradient(180deg, rgba(10,10,10,0.5), rgba(10,10,10,0))" }} />
      <div style={{ position: "absolute", left: 80, top: 262, color: PAPER }}>
        <Line t={t} at={4}>
          <span style={{ ...type(34, 700, 110), letterSpacing: "0.14em" }}>PERPLEX · "IMPRINT" TEE</span>
        </Line>
      </div>
    </>
  );
};

const S2: React.FC<{ t: number }> = ({ t }) => {
  // pull back from the cans to the whole shirt on the step; the camera settles its tilt
  const p = ramp(t, 0, BAR, EASE.linear);
  const s = 1.09 * Math.exp(0.05 * p);
  return (
    <>
      <Still file="scene-2-step.jpeg" s={s} sx={827} sy={1053} rotate={1.6 - 1.6 * p} />
      <BottomScrim from={1150} strength={0.7} />
      <div style={{ position: "absolute", left: 80, top: 1408, color: PAPER }}>
        <Line t={t} at={2} style={type(84, 800, 100)}>
          Make your mark,
        </Line>
      </div>
    </>
  );
};

const S3: React.FC<{ t: number }> = ({ t }) => {
  const s = 1.04 * Math.exp(0.055 * ramp(t, 0, BAR, EASE.linear));
  return (
    <>
      <Still file="scene-1-fence.jpeg" s={s} sx={911} sy={996} />
      <BottomScrim />
      <div style={{ position: "absolute", left: 80, top: 1408, color: PAPER }}>
        <Line t={t} at={2} style={type(84, 800, 100)}>
          Define your path.
        </Line>
      </div>
    </>
  );
};

const S4: React.FC<{ t: number }> = ({ t }) => {
  const s = 0.97 * Math.exp(0.05 * ramp(t, 0, BAR, EASE.linear));
  return (
    <>
      <Still file="scene-3-wall.jpeg" s={s} sx={910} sy={906} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1340, textAlign: "center", color: INK }}>
        <Line t={t} at={3} style={type(124, 800, 100)}>
          "Imprint"
        </Line>
        <div style={{ height: 14 }} />
        <Line t={t} at={9} style={{ ...type(36, 700, 110), letterSpacing: "0.16em" }}>
          White tee
        </Line>
      </div>
    </>
  );
};

const S5: React.FC<{ t: number }> = ({ t }) => {
  // the whole print, edge to edge, settling as the rain falls; the small globe logo ends where
  // the end card picks it up (S5_END)
  const s = 1.83 - (1.83 - S5_END.s) * ramp(t, 0, BAR, EASE.arrive);
  return <Clip file="s5.mp4" s={s} sx={959} sy={906} ax={540} ay={1620} />;
};

// the shirt's small logo in the clip: centre (954, 906), 138 px wide; where it sits at S5's last frame
const S5_END = (() => {
  const s = 1.785;
  const p = place({ w: 1920, h: 1080 }, s, 959, 906, 540, 1620);
  return { s, x: p.left + 954 * s, y: p.top + 906 * s, w: 138 * s };
})();

const LOGO = { w: 868, h: 366 };
const End: React.FC<{ t: number }> = ({ t }) => {
  // the shirt's logo lifts off into place
  const p = ramp(t, 0, 22, EASE.arrive);
  const w = S5_END.w + (620 - S5_END.w) * p;
  const cy = S5_END.y + (840 - S5_END.y) * p;
  const cx = S5_END.x + (540 - S5_END.x) * p;
  const drift = 1 + 0.025 * ramp(t, 22, BAR - 22, EASE.linear);
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <div
        style={{
          position: "absolute",
          left: cx - (w * drift) / 2,
          top: cy - ((w * LOGO.h) / LOGO.w) * drift / 2,
          width: w * drift,
          height: ((w * LOGO.h) / LOGO.w) * drift,
          background: INK,
          WebkitMaskImage: `url(${f("logo.png")})`,
          maskImage: `url(${f("logo.png")})`,
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
        }}
      />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1060, textAlign: "center", color: INK }}>
        <Line t={t} at={20} style={type(84, 800, 108)}>
          Perplex the world
        </Line>
        <div style={{ height: 22 }} />
        <Line t={t} at={28} style={{ ...type(32, 600, 110), letterSpacing: "0.14em", color: BLUE }}>
          Make your mark, define your path
        </Line>
      </div>
    </AbsoluteFill>
  );
};

export const Imprint: React.FC = () => {
  const frame = useCurrentFrame();
  const scenes = [S1, S2, S3, S4, S5, End];
  return (
    <AbsoluteFill style={{ background: INK }}>
      <FontFace />
      {scenes.map((Scene, i) => (
        <Sequence key={i} from={i * BAR} durationInFrames={BAR}>
          <Scene t={frame - i * BAR} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
