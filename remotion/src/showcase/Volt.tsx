import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import { FONT, Grain, progress } from "./shared";

/**
 * VOLT RUN CLUB — fictional community run club (energy dial: kinetic).
 * 9:16 reel locked to a 128 BPM grid: every cut, punch and flash lands on a beat, and the
 * studio-sfx soundtrack is generated from the same beat numbers (see showcase/README.md).
 */
const V = { black: "#0A0A0A", volt: "#D4FF3A", white: "#F5F5F0", grey: "#2A2A2A" };
export const VOLT_BPM = 128;
export const VOLT_FPS = 30;
const BEAT = (VOLT_FPS * 60) / VOLT_BPM; // 14.0625 frames
export const VOLT_BEATS = 18;
export const VOLT_FRAMES = Math.round(BEAT * VOLT_BEATS);

const beatFrame = (b: number) => Math.round(b * BEAT);

/** Punch: 1.08 -> 1 over the first ~6 frames of every beat. */
function usePunch() {
  const frame = useCurrentFrame();
  const into = frame - beatFrame(Math.floor(frame / BEAT));
  return interpolate(into, [0, 6], [1.08, 1], { extrapolateRight: "clamp" });
}

const Big: React.FC<{ children: React.ReactNode; size: number; color: string; style?: React.CSSProperties }> = ({ children, size, color, style }) => (
  <div
    style={{
      fontFamily: FONT.display,
      fontWeight: 700,
      fontSize: size,
      lineHeight: 0.82,
      letterSpacing: "-0.06em",
      color,
      textAlign: "center",
      ...style,
    }}
  >
    {children}
  </div>
);

const Marquee: React.FC<{ text: string; y: number; dir: 1 | -1; color: string; size?: number }> = ({ text, y, dir, color, size = 210 }) => {
  const frame = useCurrentFrame();
  const x = (frame * 14 * dir) % 1400;
  return (
    <div
      style={{
        position: "absolute",
        top: y,
        left: -1400 + x,
        whiteSpace: "nowrap",
        fontFamily: FONT.display,
        fontWeight: 700,
        fontSize: size,
        letterSpacing: "-0.05em",
        lineHeight: 1,
        color: "transparent",
        WebkitTextStroke: `3px ${color}`,
      }}
    >
      {Array.from({ length: 8 }, () => text).join(" ")}
    </div>
  );
};

const ROUTE =
  "M 300 1180 C 260 980 380 900 520 860 S 820 700 780 520 S 560 330 430 420 S 330 640 520 700 S 860 820 800 1040 S 520 1260 300 1180";

const Route: React.FC<{ start: number }> = ({ start }) => {
  const frame = useCurrentFrame();
  const p = progress(frame - start, 0, BEAT * 2.2);
  const LEN = 3000;
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <path d={ROUTE} fill="none" stroke={V.grey} strokeWidth={10} strokeLinecap="round" />
      <path d={ROUTE} fill="none" stroke={V.volt} strokeWidth={14} strokeLinecap="round" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - p)} />
      {[
        { x: 300, y: 1180, t: "PIER 9" },
        { x: 780, y: 520, t: "BRIDGE" },
        { x: 800, y: 1040, t: "MARKET ST" },
      ].map((m, i) => {
        const on = progress(frame - start, BEAT * (0.4 + i * 0.6), 8);
        return (
          <g key={m.t} opacity={on}>
            <circle cx={m.x} cy={m.y} r={22} fill={V.black} stroke={V.volt} strokeWidth={8} />
            <text x={m.x + 44} y={m.y + 12} fill={V.white} fontFamily="IBM Plex Mono" fontSize={34} letterSpacing={4}>
              {m.t}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const Bolt: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size * 1.4} viewBox="0 0 100 140">
    <polygon points="62,0 8,82 46,82 34,140 92,52 54,52" fill={color} />
  </svg>
);

export const VoltReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const frame = useCurrentFrame();
  const beat = Math.floor(frame / BEAT);
  const punch = usePunch();
  const localBeatFrame = frame - beatFrame(beat);

  let bg = V.black;
  let content: React.ReactNode = null;

  if (beat < 2) {
    // THURSDAY — stretched in on the downbeat, volt flash
    bg = V.volt;
    const stretch = interpolate(frame, [0, BEAT * 2], [2.2, 1], { extrapolateRight: "clamp" });
    content = (
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <Big size={250} color={V.black} style={{ transform: `scaleY(${stretch}) scale(${punch})` }}>
          THURS
          <br />
          DAY.
        </Big>
      </AbsoluteFill>
    );
  } else if (beat < 4) {
    content = (
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ transform: `scale(${punch})`, display: "flex", alignItems: "flex-start" }}>
          <Big size={420} color={V.white}>5:40</Big>
          <Big size={110} color={V.volt} style={{ marginTop: 40, marginLeft: 12 }}>AM</Big>
        </div>
        <div style={{ position: "absolute", bottom: 470, fontFamily: FONT.mono, fontSize: 36, letterSpacing: "0.3em", color: V.white, opacity: 0.7 }}>
          BEFORE THE CITY WAKES
        </div>
      </AbsoluteFill>
    );
  } else if (beat < 6) {
    const snap = interpolate(localBeatFrame, [0, 5], [0.2, 1], { extrapolateRight: "clamp" });
    const invert = beat === 5;
    bg = invert ? V.volt : V.black;
    content = (
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <Big size={640} color={invert ? V.black : V.volt} style={{ transform: `scaleY(${snap})` }}>
          10K
        </Big>
      </AbsoluteFill>
    );
  } else if (beat < 9) {
    content = (
      <AbsoluteFill>
        <Route start={beatFrame(6)} />
        <div style={{ position: "absolute", top: 300, left: 80, fontFamily: FONT.mono, fontSize: 34, letterSpacing: "0.24em", color: V.volt }}>
          THE BRIDGE LOOP
        </div>
      </AbsoluteFill>
    );
  } else if (beat < 13) {
    // pace counter: 6'00" -> 4'52" over 4 beats
    const secs = Math.round(interpolate(frame, [beatFrame(9), beatFrame(12.5)], [360, 292], { extrapolateRight: "clamp" }));
    const pace = `${Math.floor(secs / 60)}’${String(secs % 60).padStart(2, "0")}”`;
    content = (
      <AbsoluteFill>
        <Marquee text="RUN WITH US" y={260} dir={1} color={V.grey} />
        <Marquee text="RUN WITH US" y={1440} dir={-1} color={V.grey} />
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <div style={{ fontFamily: FONT.mono, fontSize: 36, letterSpacing: "0.3em", color: V.white, marginBottom: 20 }}>GROUP PACE / KM</div>
          <Big size={300} color={V.volt} style={{ fontVariantNumeric: "tabular-nums", transform: `scale(${punch})` }}>
            {pace}
          </Big>
          <div style={{ fontFamily: FONT.mono, fontSize: 32, letterSpacing: "0.2em", color: V.white, marginTop: 34, opacity: 0.7 }}>
            NOBODY GETS DROPPED
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  } else if (beat < 15) {
    const second = beat === 14;
    bg = second ? V.white : V.black;
    content = (
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <Big size={300} color={second ? V.black : V.white} style={{ transform: `scale(${punch}) rotate(${second ? -4 : 0}deg)` }}>
          {second ? (
            <>
              A<br />FRIEND.
            </>
          ) : (
            <>BRING</>
          )}
        </Big>
      </AbsoluteFill>
    );
  } else {
    // end card
    const local = frame - beatFrame(15);
    const inP = progress(local, 0, 14);
    bg = V.volt;
    content = (
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ transform: `scale(${0.9 + 0.1 * inP})`, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <Bolt size={150} color={V.black} />
          <Big size={230} color={V.black} style={{ marginTop: 36 }}>
            VOLT
          </Big>
          <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 64, letterSpacing: "0.32em", color: V.black, marginTop: 8, marginLeft: "0.32em" }}>
            RUN CLUB
          </div>
          <div
            style={{
              marginTop: 90,
              padding: "22px 40px",
              border: `4px solid ${V.black}`,
              fontFamily: FONT.mono,
              fontWeight: 600,
              fontSize: 34,
              letterSpacing: "0.16em",
              color: V.black,
              opacity: progress(local, 6, 10),
            }}
          >
            THU 5:40AM — PIER 9 — FREE
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // beat ticker along the bottom safe edge
  const ticker = (
    <div style={{ position: "absolute", bottom: 300, left: 80, right: 80, display: "flex", gap: 10 }}>
      {Array.from({ length: VOLT_BEATS }, (_, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            height: 8,
            background: i <= beat ? (bg === V.black ? V.volt : V.black) : bg === V.black ? V.grey : "rgba(10,10,10,0.18)",
          }}
        />
      ))}
    </div>
  );

  return (
    <AbsoluteFill style={{ background: bg, overflow: "hidden" }}>
      {content}
      {beat < 15 ? ticker : null}
      <Grain opacity={0.1} />
      {muted ? null : <Audio src={staticFile("showcase/volt/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};
