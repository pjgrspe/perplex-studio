/*
 * IMPRINT — jump-off test, 4 s, 9:16. Proof of one moment before the full film is rebuilt.
 *
 * The figure on the print is cut out of the real artwork (the fence still) and comes alive as a
 * paper cut-out: he peels off the shirt, leaves his empty shape in the cotton, lands below the
 * print and sprays MAKE YOUR MARK, then hops out of frame. Stop-motion cadence (15 fps holds) for
 * everything he does; the camera push stays smooth so the cadence reads as a choice.
 *
 * 90 BPM, 20 frames a beat.
 *   0- 20  beat 1  close on the figure, untouched. Quiet push.
 *  20- 28  beat 2  he lifts off the cotton (shadow grows under him).
 *  28- 44          leap: arc down to the blank cotton under the print, shrinking as he drops.
 *  44- 98  beat 3-5 lands, sprays the line left to right, bobbing on each beat.
 *  98-122          hops out of frame right; the camera pulls back to the whole shirt.
 * 122-140          the payoff held: his empty shape in the print, his line under it.
 */
import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame } from "@perplex/frames";
import { EASE, ramp } from "../../studio/motion";

export const JUMP = { fps: 30, width: 1080, height: 1920, duration: 140 };
const f = (name: string) => staticFile(`films/imprint/${name}`);

// world = the fence still, in its own pixels
const SRC = { w: 1817, h: 2272 };
// the cut-out sprite and where it sat on the shirt
const SPR = { x: 592, y: 998, w: 636, h: 555 };
const CAN = { x: 558, y: 118 }; // nozzle inside the sprite
// the tag, in world pixels (under the print, on blank cotton)
const TAG = { x0: 720, x1: 1240, cy: 1690, size: 86 };

const INK_BLUE = "rgb(28, 86, 150)";

const step = (t: number, hold = 2) => Math.floor(t / hold) * hold;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const Fonts: React.FC = () => {
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => {
    document.fonts.load('100px "WetPaint"').then(() => continueRender(h));
  }, [h]);
  return <style>{`@font-face { font-family: "WetPaint"; src: url(${f("wetpaint.ttf")}) format("truetype"); }`}</style>;
};

// spray path: a zigzag across the line, like a hand filling letters
const PATH_N = 700;
const ZIGS = 13;
function sprayPoint(u: number) {
  const x = lerp(TAG.x0 - 20, TAG.x1 + 20, u);
  const y = TAG.cy - TAG.size * 0.32 + Math.sin(u * Math.PI * 2 * ZIGS) * TAG.size * 0.42;
  return { x, y };
}
const SPRAY_FROM = 48;
const SPRAY_TO = 96;

const Tag: React.FC<{ u: number; ts: number }> = ({ u, ts }) => {
  const pts = [];
  const n = Math.floor(u * PATH_N);
  for (let i = 0; i <= n; i += 2) pts.push(sprayPoint(i / PATH_N));
  const box = { x: TAG.x0 - 80, y: TAG.cy - TAG.size * 1.3, w: TAG.x1 - TAG.x0 + 160, h: TAG.size * 2.4 };
  const text = (
    <text
      x={(TAG.x0 + TAG.x1) / 2}
      y={TAG.cy}
      textAnchor="middle"
      style={{ fontFamily: "WetPaint", fontSize: TAG.size }}
      textLength={TAG.x1 - TAG.x0}
      lengthAdjust="spacingAndGlyphs"
    >
      MAKE YOUR MARK
    </text>
  );
  const nozzle = sprayPoint(u);
  return (
    <svg
      style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, overflow: "visible", mixBlendMode: "multiply" }}
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
    >
      <defs>
        <radialGradient id="soft">
          <stop offset="0%" stopColor="#fff" stopOpacity="1" />
          <stop offset="60%" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="paint" maskUnits="userSpaceOnUse" x={box.x - 200} y={box.y - 200} width={box.w + 400} height={box.h + 600}>
          {pts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={70} fill="url(#soft)" />
          ))}
          {/* drips run down after the paint has landed */}
          {u > 0 ? <rect x={box.x} y={TAG.cy - 10} width={Math.max(0, nozzle.x - 90 - box.x)} height={box.h} fill="#fff" /> : null}
        </mask>
        <filter id="mist">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      {/* overspray haze */}
      <g mask="url(#paint)" opacity={0.28} filter="url(#mist)" fill={INK_BLUE}>
        {text}
      </g>
      <g mask="url(#paint)" fill={INK_BLUE} stroke="#141414" strokeWidth={5} paintOrder="stroke">
        {text}
      </g>
      {/* mist at the nozzle while spraying */}
      {u > 0 && u < 1
        ? Array.from({ length: 26 }, (_, i) => {
            const a = rand(ts * 31 + i) * Math.PI * 2;
            const r = 10 + rand(ts * 17 + i * 3) * 70;
            return (
              <circle
                key={i}
                cx={nozzle.x + Math.cos(a) * r}
                cy={nozzle.y + Math.sin(a) * r}
                r={1.5 + rand(i * 7 + ts) * 3}
                fill={INK_BLUE}
                opacity={0.35 + rand(i + ts * 5) * 0.4}
              />
            );
          })
        : null}
    </svg>
  );
};

export const JumpTest: React.FC = () => {
  const t = useCurrentFrame();
  const ts = step(t); // stop-motion time for everything the figure does

  // camera (smooth, never stepped; always covers the frame):
  //  close on the figure -> follows him down -> pans with the spray -> pulls back to the payoff
  const K0 = 0.42;
  const nozX = sprayPoint(ramp(t, SPRAY_FROM, SPRAY_TO - SPRAY_FROM, EASE.linear)).x;
  const follow = nozX - 120; // keep him left of centre, the line ahead of him
  const A = { s: 1.55 * (1 + 0.03 * ramp(t, 0, 26, EASE.linear)), fx: 910, fy: 1262, py: 880 };
  const B = { s: 1.42, fx: follow, fy: TAG.cy - 60, py: 1020 };
  const C = { s: 1.0, fx: 930, fy: 1450, py: 960 };
  const ab = ramp(t, 26, 22, EASE.travel);
  const bc = ramp(t, 98, 24, EASE.travel);
  const mix = (k: "s" | "fx" | "fy" | "py") => lerp(lerp(A[k], B[k], ab), C[k], bc);
  const s = mix("s");
  const knock = t === 46 ? 8 : t === 47 ? -3 : 0;
  const tx = Math.min(0, Math.max(1080 - SRC.w * s, 540 - mix("fx") * s));
  const ty = Math.min(0, Math.max(1920 - SRC.h * s, mix("py") - mix("fy") * s)) + knock;
  void K0;

  const lifted = t >= 20;

  // figure: centre, scale, rotation, height above the cotton (for the shadow)
  const rest = { x: SPR.x + SPR.w / 2, y: SPR.y + SPR.h / 2 };
  const K = 0.42;
  const land = { x: TAG.x0 - 20 - (CAN.x - SPR.w / 2) * K, y: TAG.cy - TAG.size * 0.32 - (CAN.y - SPR.h / 2) * K };
  let cx = rest.x;
  let cy = rest.y;
  let k = 1;
  let rot = 0;
  let lift = 0;
  let squash = 1;
  if (ts >= 20 && ts < 28) {
    const p = (ts - 20) / 8;
    lift = 26 * p;
    k = 1 + 0.05 * p;
    rot = -3 * p;
    squash = ts >= 24 ? 0.94 : 1; // crouch before the jump
  } else if (ts >= 28 && ts < 44) {
    const p = (ts - 28) / 16;
    const e = EASE.travel(p);
    cx = lerp(rest.x, land.x, e);
    cy = lerp(rest.y, land.y, e) - Math.sin(p * Math.PI) * 340;
    k = lerp(1.05, K, e);
    rot = lerp(-3, -360 + 0, e) * 0 + Math.sin(p * Math.PI) * -24;
    lift = lerp(26, 0, e) + Math.sin(p * Math.PI) * 120;
    squash = 1;
  } else if (ts >= 44 && ts < 98) {
    const u = ramp(ts, SPRAY_FROM, SPRAY_TO - SPRAY_FROM, EASE.linear);
    const nz = sprayPoint(u);
    cx = nz.x - (CAN.x - SPR.w / 2) * K;
    cy = nz.y - (CAN.y - SPR.h / 2) * K;
    k = K;
    const beatP = ((ts - 44) % 20) / 20;
    lift = Math.sin(beatP * Math.PI) * 10;
    cy -= lift;
    rot = Math.sin(((ts - 44) / 20) * Math.PI) * 4;
    squash = ts < 48 ? 0.88 : 1; // landing
  } else if (ts >= 98) {
    const p = Math.min(1, (ts - 98) / 12);
    const start = sprayPoint(1);
    const sx0 = start.x - (CAN.x - SPR.w / 2) * K;
    const sy0 = start.y - (CAN.y - SPR.h / 2) * K;
    cx = lerp(sx0, sx0 + 900, p);
    cy = sy0 - Math.sin(Math.min(p, 1) * Math.PI * 0.8) * 260;
    k = K;
    rot = 18 * p;
    lift = 80 * p;
  }

  const u = ramp(ts, SPRAY_FROM, SPRAY_TO - SPRAY_FROM, EASE.linear);
  const w = SPR.w * k;
  const h = SPR.h * k * squash;

  return (
    <AbsoluteFill style={{ background: "#111", overflow: "hidden" }}>
      <Fonts />
      <div style={{ position: "absolute", left: 0, top: 0, width: SRC.w, height: SRC.h, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
        <Img src={f(lifted ? "fence-empty.jpeg" : "scene-1-fence.jpeg")} style={{ position: "absolute", inset: 0, width: SRC.w, height: SRC.h }} />
        {ts >= SPRAY_FROM ? <Tag u={u} ts={ts} /> : null}
        {lifted ? (
          <>
            {/* shadow on the cotton: further and softer the higher he is */}
            <Img
              src={f("figure.png")}
              style={{
                position: "absolute",
                left: cx - w / 2 + lift * 0.5,
                top: cy - h / 2 + lift * 0.8 + (h - SPR.h * k) / 2,
                width: w,
                height: h,
                transform: `rotate(${rot}deg)`,
                filter: `brightness(0) blur(${4 + lift * 0.12}px)`,
                opacity: 0.28,
              }}
            />
            <Img
              src={f("figure.png")}
              style={{
                position: "absolute",
                left: cx - w / 2,
                top: cy - h / 2 + (SPR.h * k - h),
                width: w,
                height: h,
                transform: `rotate(${rot}deg)`,
              }}
            />
          </>
        ) : null}
      </div>
      <Audio src={f("jump-bed.wav")} />
    </AbsoluteFill>
  );
};
