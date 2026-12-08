import React from "react";
import { AbsoluteFill, Audio, Freeze, Img, interpolate, Sequence, staticFile, useCurrentFrame } from "@perplex/frames";
import { HaldenFilm, HaldenPoster } from "./Halden";
import { LedgerlyAd, LedgerlyTrailer } from "./Ledgerly";
import { NinthRoomPoster } from "./NinthRoom";
import { OroMenu, OroOrder, OroPoster } from "./Oro";
import { easeInOut, easeOut, FONT, Grain, progress, WordRise } from "./shared";
import { VoltReel } from "./Volt";

/**
 * PERPLEX Studio launch film. 22s at 120 BPM: one beat = 15 frames, one bar = 60.
 * Every brand on screen is the real gallery composition rendered live, not a video file.
 *
 *   0-180   cold open: /studio init, then "One brand file." while the Energy Dial sweeps
 *   180-420 the work, one bar each: Reels (Volt), 3D product (Halden), launch films (Ledgerly), posters
 *   420-480 breakdown: checked before it ships
 *   480-540 the wall: every piece snaps in on the 16ths
 *   540-660 end card
 */
export const LAUNCH_FRAMES = 660;
const BEAT = 15;

const P = {
  bg: "#09090B",
  ink: "#F5F4F0",
  ink2: "#C9C8C2",
  muted: "#8F8F98",
  line: "rgba(245,244,240,0.12)",
  crimson: "#C8102E",
};

const DIALS = [
  { name: "Editorial", bpm: 92, color: "#C8102E" },
  { name: "Commercial", bpm: 116, color: "#F2DC4B" },
  { name: "Kinetic", bpm: 128, color: "#D4FF3A" },
  { name: "Tactile", bpm: 102, color: "#FF6A2B" },
  { name: "Hardware", bpm: 120, color: "#E7E3DA" },
];

/** Renders a native-size composition scaled into a box, starting at its own frame `offset`. */
const Embed: React.FC<{
  w: number;
  h: number;
  scale: number;
  offset?: number;
  freeze?: number;
  boxH?: number;
  shiftY?: number;
  radius?: number;
  children: React.ReactNode;
}> = ({ w, h, scale, offset = 0, freeze, boxH, shiftY = 0, radius = 6, children }) => (
  <div style={{ width: w * scale, height: boxH ?? h * scale, position: "relative", overflow: "hidden", borderRadius: radius }}>
    <div style={{ position: "absolute", left: 0, top: shiftY, width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left" }}>
      {freeze !== undefined ? (
        <Freeze frame={freeze}>{children}</Freeze>
      ) : (
        <Sequence from={-offset} layout="none">
          {children}
        </Sequence>
      )}
    </div>
  </div>
);

const Mono: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({
  children,
  color = P.muted,
  size = 22,
  style,
}) => <div style={{ fontFamily: FONT.mono, fontSize: size, letterSpacing: "0.02em", color, ...style }}>{children}</div>;

// ---------------------------------------------------------------- 0-120 cold open

const ColdOpen: React.FC = () => {
  const f = useCurrentFrame();
  const cmd = "/studio init";
  const typed = cmd.slice(0, Math.max(0, Math.floor((f - 8) / 3)));
  const cursorOn = Math.floor(f / 7.5) % 2 === 0;
  const termOut = progress(f, 46, 10, easeInOut);

  // Dial sweep: Editorial holds for a full second once the panel is in, then one stop every 24 frames
  const pos = interpolate(f, [52, 84, 92, 108, 116, 132, 140, 156, 164], [0, 0, 1, 1, 2, 2, 3, 3, 4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeInOut,
  });
  const idx = Math.min(4, Math.round(pos));
  const accent = DIALS[idx].color;
  const panel = progress(f, 50, 12);

  return (
    <AbsoluteFill style={{ background: P.bg }}>
      {f < 58 ? (
        <AbsoluteFill style={{ justifyContent: "center", paddingLeft: 200, opacity: 1 - termOut, transform: `translateY(${-termOut * 30}px)` }}>
          <div style={{ fontFamily: FONT.mono, fontSize: 72, color: P.ink, display: "flex", alignItems: "center" }}>
            <span style={{ color: P.muted, marginRight: 28 }}>$</span>
            {typed}
            <span style={{ width: 34, height: 74, marginLeft: 8, background: cursorOn ? P.crimson : "transparent" }} />
          </div>
          <Mono size={26} style={{ marginTop: 28, marginLeft: 76, opacity: progress(f, 38, 10) }}>
            reading your brand…
          </Mono>
        </AbsoluteFill>
      ) : null}

      {f >= 54 ? (
        <AbsoluteFill style={{ padding: "0 200px", justifyContent: "center" }}>
          <WordRise
            text="One brand file."
            start={54}
            stagger={4}
            dur={14}
            accentWord="file."
            accentStyle={{ paddingRight: "0.12em", fontFamily: FONT.serif, fontStyle: "italic", fontWeight: 400, color: accent, letterSpacing: "-0.01em" }}
            style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 200, letterSpacing: "-0.05em", lineHeight: 1, color: P.ink }}
          />
          <div style={{ marginTop: 70, opacity: panel, transform: `translateY(${(1 - panel) * 24}px)` }}>
            <div style={{ position: "relative", height: 4, background: P.line, borderRadius: 4 }}>
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  height: 4,
                  width: "20%",
                  left: `${pos * 20}%`,
                  background: accent,
                  borderRadius: 4,
                }}
              />
            </div>
            <div style={{ display: "flex", marginTop: 22 }}>
              {DIALS.map((d, i) => {
                const on = idx === i;
                return (
                  <div key={d.name} style={{ width: "20%" }}>
                    <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 38, letterSpacing: "-0.02em", color: on ? P.ink : P.muted }}>
                      {d.name}
                    </div>
                    <Mono size={22} style={{ marginTop: 6 }}>
                      {d.bpm} bpm
                    </Mono>
                  </div>
                );
              })}
            </div>
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 120-360 the work

const WorkBlock: React.FC<{
  word: string;
  meta: string;
  accent: string;
  mediaW: number;
  children: React.ReactNode;
}> = ({ word, meta, accent, mediaW, children }) => {
  const f = useCurrentFrame();
  // Start mid-ease so the first frame of every cut already reads (no black frame on the beat)
  const inP = progress(f, -4, 10);
  const mediaP = progress(f, -5, 12);
  const push = 1 + f * 0.0007;
  const beatPulse = 1 - (f % BEAT) / BEAT;
  return (
    <AbsoluteFill style={{ background: P.bg, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(60% 70% at 72% 50%, ${accent}22 0%, transparent 70%)`,
        }}
      />
      <div style={{ position: "absolute", left: 130, top: 0, bottom: 0, width: 1920 - mediaW - 300, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ overflow: "hidden", paddingBottom: 12 }}>
          <div
            style={{
              fontFamily: FONT.display,
              fontWeight: 700,
              fontSize: 148,
              lineHeight: 0.95,
              letterSpacing: "-0.05em",
              color: P.ink,
              transform: `translateY(${(1 - inP) * 105}%)`,
            }}
          >
            {word}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 30, opacity: progress(f, 6, 10) }}>
          <span style={{ width: 14, height: 14, borderRadius: 7, background: accent, transform: `scale(${0.8 + beatPulse * 0.4})` }} />
          <Mono size={28} color={P.ink2}>
            {meta}
          </Mono>
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          right: 130,
          top: "50%",
          transform: `translate(${(1 - mediaP) * 90}px, -50%) scale(${push})`,
          opacity: mediaP,
          transformOrigin: "center",
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};

const PosterFan: React.FC = () => {
  const f = useCurrentFrame();
  const posters = [
    { node: <OroPoster />, freeze: 89, rot: -7, x: -250 },
    { node: <NinthRoomPoster index={1} />, freeze: 89, rot: 0, x: 0 },
    { node: <HaldenPoster variant="dark" />, freeze: 0, rot: 7, x: 250 },
  ];
  return (
    <div style={{ position: "relative", width: 1000, height: 760 }}>
      {posters.map((p, i) => {
        const pi = progress(f, i * BEAT - 4, 12);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 500 - 270 + p.x,
              top: 40,
              transform: `translateY(${(1 - pi) * 140}px) rotate(${p.rot * pi}deg)`,
              opacity: pi,
              boxShadow: "0 40px 80px rgba(0,0,0,0.55)",
            }}
          >
            <Embed w={1080} h={1350} scale={0.5} freeze={p.freeze} radius={4}>
              {p.node}
            </Embed>
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------- 360-420 checks

const Checks: React.FC = () => {
  const f = useCurrentFrame();
  const lines = [
    { ok: true, text: "contrast, WCAG AA" },
    { ok: true, text: "0.3s per word, settled" },
    { ok: true, text: "9:16 safe zones" },
    { ok: false, text: "Visual Critic checks passed." },
  ];
  return (
    <AbsoluteFill style={{ background: P.bg, padding: "0 200px", justifyContent: "center" }}>
      <WordRise
        text="Checked before it ships."
        start={0}
        stagger={3}
        dur={12}
        accentWord="ships."
        accentStyle={{ paddingRight: "0.12em", fontFamily: FONT.serif, fontStyle: "italic", fontWeight: 400, color: P.crimson }}
        style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 128, letterSpacing: "-0.045em", color: P.ink, lineHeight: 1 }}
      />
      <div style={{ marginTop: 64, display: "flex", flexDirection: "column", gap: 18 }}>
        {lines.map((l, i) => {
          const p = progress(f, 6 + i * 12, 6);
          return (
            <div key={i} style={{ fontFamily: FONT.mono, fontSize: 40, color: P.ink2, opacity: p, transform: `translateX(${(1 - p) * -20}px)`, display: "flex", gap: 24, alignItems: "center" }}>
              {l.ok ? (
                <span style={{ color: "#6EE7A0" }}>✓</span>
              ) : (
                <span style={{ background: "#6EE7A0", color: P.bg, fontWeight: 600, padding: "2px 12px", borderRadius: 4 }}>PASS</span>
              )}
              {l.text}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 420-480 the wall

const Wall: React.FC = () => {
  const f = useCurrentFrame();
  const W = 300;
  const H = 375;
  const s = W / 1080;
  const tiles: { node: React.ReactNode; freeze: number; tall?: boolean }[] = [
    { node: <HaldenPoster variant="dark" />, freeze: 0 },
    { node: <OroPoster />, freeze: 89 },
    { node: <VoltReel muted />, freeze: 140, tall: true },
    { node: <NinthRoomPoster index={0} />, freeze: 89 },
    { node: <LedgerlyAd />, freeze: 0 },
    { node: <NinthRoomPoster index={2} />, freeze: 89 },
    { node: <OroMenu />, freeze: 59 },
    { node: <HaldenPoster variant="light" />, freeze: 0 },
    { node: <NinthRoomPoster index={1} />, freeze: 89 },
    { node: <OroOrder />, freeze: 59 },
  ];
  const zoom = interpolate(f, [20, 60], [1, 0.94], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
  return (
    <AbsoluteFill style={{ background: P.bg, alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(5, ${W}px)`, gap: 24, transform: `scale(${zoom})` }}>
        {tiles.map((t, i) => {
          const p = progress(f, i * 3.75 - 4, 8);
          return (
            <div key={i} style={{ opacity: p, transform: `scale(${0.88 + p * 0.12})` }}>
              <Embed w={1080} h={t.tall ? 1920 : 1350} scale={s} freeze={t.freeze} boxH={H} shiftY={t.tall ? -((1920 * s - H) / 2) : 0} radius={4}>
                {t.node}
              </Embed>
            </div>
          );
        })}
      </div>
      <Mono size={26} color={P.ink2} style={{ position: "absolute", bottom: 46, opacity: progress(f, 30, 10) }}>
        Five made-up brands · no stock, no AI images · every frame from code
      </Mono>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 480-600 end card

const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const chip = progress(f, 16, 14);
  const foot = progress(f, 26, 14);
  return (
    <AbsoluteFill style={{ background: P.bg, alignItems: "center", justifyContent: "center" }}>
      <AbsoluteFill style={{ background: `radial-gradient(50% 55% at 50% 52%, ${P.crimson}2E 0%, transparent 70%)`, opacity: progress(f, 0, 30) }} />
      <Img src={staticFile("showcase/launch/logo.png")} style={{ width: 120, opacity: progress(f, 0, 12), marginBottom: 46 }} />
      <WordRise
        text="Ship in “code.”"
        start={2}
        stagger={4}
        dur={16}
        accentWord="“code.”"
        accentStyle={{ paddingRight: "0.12em", fontFamily: FONT.serif, fontStyle: "italic", fontWeight: 400, color: P.crimson, letterSpacing: "-0.01em", fontSize: "1.1em" }}
        style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 210, letterSpacing: "-0.05em", lineHeight: 1, color: P.ink, justifyContent: "center" }}
      />
      <div
        style={{
          marginTop: 64,
          opacity: chip,
          transform: `translateY(${(1 - chip) * 20}px)`,
          fontFamily: FONT.mono,
          fontSize: 38,
          color: P.ink,
          padding: "22px 34px",
          border: `1px solid rgba(245,244,240,0.24)`,
          borderRadius: 16,
          background: "#111115",
        }}
      >
        <span style={{ color: P.muted, marginRight: 22 }}>$</span>npx skills add pjgrspe/perplex-studio
      </div>
      <div style={{ marginTop: 36, opacity: foot, fontFamily: FONT.sans, fontSize: 30, color: P.ink2 }}>
        Free and open source · Claude Code, Codex, Cursor, Gemini
      </div>
    </AbsoluteFill>
  );
};

export const PerplexLaunch: React.FC = () => (
  <AbsoluteFill style={{ background: P.bg }}>
    <Sequence durationInFrames={180}>
      <ColdOpen />
    </Sequence>
    <Sequence from={180} durationInFrames={60}>
      <WorkBlock word="Reels." meta="Kinetic · 9:16 · 128 bpm" accent="#D4FF3A" mediaW={497}>
        <Embed w={1080} h={1920} scale={0.46} offset={96}>
          <VoltReel muted />
        </Embed>
      </WorkBlock>
    </Sequence>
    <Sequence from={240} durationInFrames={60}>
      <WorkBlock word="3D product." meta="Hardware · Three.js · 120 bpm" accent="#E7E3DA" mediaW={1040}>
        <Embed w={1920} h={1080} scale={0.54} offset={96}>
          <HaldenFilm muted />
        </Embed>
      </WorkBlock>
    </Sequence>
    <Sequence from={300} durationInFrames={60}>
      <WorkBlock word="Launch films." meta="Commercial · live React UI" accent="#F2DC4B" mediaW={1040}>
        <Embed w={1920} h={1080} scale={0.54} offset={168}>
          <LedgerlyTrailer muted />
        </Embed>
      </WorkBlock>
    </Sequence>
    <Sequence from={360} durationInFrames={60}>
      <WorkBlock word="Posters." meta="Tactile · Editorial · Hardware" accent="#FF6A2B" mediaW={1000}>
        <PosterFan />
      </WorkBlock>
    </Sequence>
    <Sequence from={420} durationInFrames={60}>
      <Checks />
    </Sequence>
    <Sequence from={480} durationInFrames={60}>
      <Wall />
    </Sequence>
    <Sequence from={540} durationInFrames={120}>
      <EndCard />
    </Sequence>
    <Grain opacity={0.06} />
    <Audio src={staticFile("showcase/launch/soundtrack.wav")} />
  </AbsoluteFill>
);
