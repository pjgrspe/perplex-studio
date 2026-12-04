import React from "react";
import { AbsoluteFill, Audio, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { FONT, Grain, progress, WordRise } from "./shared";

/**
 * HALDEN AUDIO — fictional hardware brand (energy dial: hardware).
 * Every product image is a deterministic frame from templates/threejs-studio (?t=..&cam=..&hud=0),
 * captured headless; the soundtrack is studio-sfx with a hand-written cue sheet.
 */
const H = {
  graphite: "#101214",
  amber: "#F2A93B",
  bone: "#E7E3DA",
  signal: "#FF4F1A",
  ink: "#141414",
  steel: "#8B8F96",
};

const asset = (f: string) => staticFile(`showcase/halden/${f}`);

const SPECS = [
  { n: "08", label: "Velocity pads" },
  { n: "04", label: "Macro encoders" },
  { n: "14h", label: "Battery" },
  { n: "1.1kg", label: "6061 aluminum" },
];

const MonoRow: React.FC<{ left: string; right: string; color: string; rule?: string }> = ({ left, right, color, rule }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      fontFamily: FONT.mono,
      fontSize: 22,
      letterSpacing: "0.16em",
      textTransform: "uppercase",
      color,
      paddingBottom: 18,
      borderBottom: `1.5px solid ${rule ?? color}`,
    }}
  >
    <span>{left}</span>
    <span>{right}</span>
  </div>
);

/* ------------------------------------------------------------------ */
/* Poster 1080x1350 — dark (turntable frame) and light (top-down plate) */
/* ------------------------------------------------------------------ */
export const HaldenPoster: React.FC<{ variant: "dark" | "light" }> = ({ variant }) => {
  const dark = variant === "dark";
  const bg = dark ? H.graphite : H.bone;
  const fg = dark ? H.bone : H.ink;
  const accent = dark ? H.amber : H.signal;
  const plate = dark ? asset("hero-dark.jpg") : asset("top-light.jpg");

  return (
    <AbsoluteFill style={{ background: bg, color: fg, overflow: "hidden" }}>
      {/* product plate, edge-feathered into the paper so the render's cyclorama disappears */}
      <Img
        src={plate}
        style={{
          position: "absolute",
          left: dark ? -420 : -153,
          top: dark ? 300 : 470,
          width: dark ? 1920 : 1400,
          maskImage: "radial-gradient(ellipse 46% 50% at 50% 54%, #000 55%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 46% 50% at 50% 54%, #000 55%, transparent 100%)",
        }}
      />

      {/* monumental model number */}
      <div
        style={{
          position: "absolute",
          top: 104,
          left: 56,
          fontFamily: FONT.display,
          fontWeight: 700,
          fontSize: 430,
          lineHeight: 0.8,
          letterSpacing: "-0.07em",
          color: dark ? "transparent" : accent,
          WebkitTextStroke: dark ? `3px ${accent}` : undefined,
        }}
      >
        H-1
      </div>

      <div style={{ position: "absolute", top: 56, left: 56, right: 56 }}>
        <MonoRow left="Halden Audio" right="Field Series / 01" color={fg} rule={dark ? "#2A2D33" : "#CFCAC0"} />
      </div>

      <div
        style={{
          position: "absolute",
          right: 56,
          top: 470,
          width: 420,
          textAlign: "right",
          fontFamily: FONT.serif,
          fontSize: 76,
          lineHeight: 0.98,
          letterSpacing: "-0.01em",
        }}
      >
        Sound you can <span style={{ fontStyle: "italic", color: accent }}>hold.</span>
      </div>

      {/* spec grid */}
      <div
        style={{
          position: "absolute",
          left: 56,
          right: 56,
          bottom: 150,
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          borderTop: `1.5px solid ${dark ? "#2A2D33" : "#CFCAC0"}`,
        }}
      >
        {SPECS.map((s, i) => (
          <div key={s.n} style={{ paddingTop: 22, paddingLeft: i === 0 ? 0 : 22, borderLeft: i === 0 ? "none" : `1.5px solid ${dark ? "#2A2D33" : "#CFCAC0"}` }}>
            <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 58, letterSpacing: "-0.03em", lineHeight: 1 }}>{s.n}</div>
            <div style={{ fontFamily: FONT.mono, fontSize: 18, letterSpacing: "0.12em", textTransform: "uppercase", marginTop: 10, color: dark ? H.steel : "#6B675F" }}>
              {s.label}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          left: 56,
          right: 56,
          bottom: 56,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: FONT.mono,
          fontSize: 22,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
        }}
      >
        <span>
          <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 6, background: accent, marginRight: 14 }} />
          Preorders open Mar 03
        </span>
        <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 40, letterSpacing: "-0.02em", textTransform: "none" }}>$449</span>
      </div>
      <Grain opacity={dark ? 0.1 : 0.14} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Launch film 1920x1080, 10s @ 30fps, cut on a 120 BPM grid (15f/beat) */
/* ------------------------------------------------------------------ */
const ColdOpen: React.FC = () => {
  const frame = useCurrentFrame();
  const line = progress(frame, 0, 26);
  const fadeOut = interpolate(frame, [52, 60], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#0A0B0D", color: H.bone, opacity: fadeOut }}>
      <div style={{ position: "absolute", top: 700, left: 160, height: 2, width: 1600 * line, background: H.amber }} />
      <div
        style={{
          position: "absolute",
          top: 730,
          left: 160,
          fontFamily: FONT.mono,
          fontSize: 22,
          letterSpacing: "0.2em",
          color: H.steel,
          opacity: progress(frame, 10, 14),
        }}
      >
        HALDEN AUDIO — FIELD SERIES / 01
      </div>
      <WordRise
        text="Sound you can hold."
        start={12}
        stagger={5}
        accentWord="hold."
        accentStyle={{ fontStyle: "italic", color: H.amber }}
        style={{ position: "absolute", left: 152, top: 420, fontFamily: FONT.serif, fontSize: 200, lineHeight: 1, letterSpacing: "-0.02em" }}
      />
    </AbsoluteFill>
  );
};

const Turntable: React.FC = () => {
  const frame = useCurrentFrame(); // 0..120
  const push = interpolate(frame, [0, 120], [1.18, 1.3]);
  return (
    <AbsoluteFill style={{ background: H.graphite }}>
      <AbsoluteFill style={{ transform: `translateX(560px) scale(${push})`, transformOrigin: "50% 60%" }}>
        <OffthreadVideo src={asset("turntable.mp4")} muted />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(90deg, #101214 0%, #101214 24%, rgba(16,18,20,0.55) 40%, rgba(16,18,20,0) 62%)" }} />
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 110,
          fontFamily: FONT.display,
          fontWeight: 700,
          fontSize: 300,
          lineHeight: 0.8,
          letterSpacing: "-0.07em",
          color: "transparent",
          WebkitTextStroke: `2.5px ${H.amber}`,
          opacity: progress(frame, 0, 12),
          transform: `translateY(${(1 - progress(frame, 0, 20)) * 40}px)`,
        }}
      >
        H-1
      </div>
      <div style={{ position: "absolute", left: 120, top: 470, display: "flex", flexDirection: "column", gap: 26 }}>
        {SPECS.map((s, i) => {
          const p = progress(frame, 15 + i * 15, 16); // one spec per beat
          return (
            <div key={s.n} style={{ display: "flex", alignItems: "baseline", gap: 26, opacity: p, transform: `translateX(${(1 - p) * -40}px)` }}>
              <span style={{ fontFamily: FONT.mono, fontSize: 20, color: H.amber, width: 40 }}>{String(i + 1).padStart(2, "0")}</span>
              <span style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 64, color: H.bone, letterSpacing: "-0.03em", width: 210 }}>{s.n}</span>
              <span style={{ fontFamily: FONT.mono, fontSize: 22, letterSpacing: "0.14em", textTransform: "uppercase", color: H.steel }}>{s.label}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Macro: React.FC = () => {
  const frame = useCurrentFrame(); // 0..60
  const zoom = interpolate(frame, [0, 60], [1.0, 1.08]);
  return (
    <AbsoluteFill style={{ background: H.bone }}>
      <Img src={asset("macro-light.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})`, transformOrigin: "60% 55%" }} />
      <WordRise
        text="Machined from one block."
        start={4}
        stagger={4}
        accentWord="block."
        accentStyle={{ fontStyle: "italic", color: H.signal }}
        style={{ position: "absolute", left: 120, top: 120, width: 900, fontFamily: FONT.serif, fontSize: 120, lineHeight: 0.98, color: H.ink }}
      />
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame(); // 0..60
  const wipe = progress(frame, 0, 18);
  return (
    <AbsoluteFill style={{ background: H.bone, color: H.ink }}>
      <Img
        src={asset("hero-light.jpg")}
        style={{
          position: "absolute",
          right: -160,
          top: 40,
          width: 1400,
          clipPath: `inset(0 0 0 ${(1 - wipe) * 100}%)`,
          maskImage: "radial-gradient(ellipse 50% 50% at 50% 55%, #000 60%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 50% 50% at 50% 55%, #000 60%, transparent 100%)",
        }}
      />
      <div style={{ position: "absolute", left: 120, top: 300 }}>
        <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 150, letterSpacing: "-0.05em", lineHeight: 0.9, opacity: progress(frame, 4, 14) }}>
          HALDEN
        </div>
        <div style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: 72, marginTop: 18, color: H.signal, opacity: progress(frame, 10, 14) }}>
          H-1 Field Synth
        </div>
        <div style={{ marginTop: 64, fontFamily: FONT.mono, fontSize: 26, letterSpacing: "0.14em", textTransform: "uppercase", opacity: progress(frame, 18, 14) }}>
          $449 — Preorders open Mar 03
        </div>
      </div>
      <div style={{ position: "absolute", left: 120, right: 120, bottom: 90, height: 2, background: H.ink, transform: `scaleX(${progress(frame, 6, 30)})`, transformOrigin: "left" }} />
    </AbsoluteFill>
  );
};

export const HaldenFilm: React.FC<{ muted?: boolean }> = ({ muted = false }) => (
  <AbsoluteFill style={{ background: "#0A0B0D" }}>
    <Sequence durationInFrames={60}>
      <ColdOpen />
    </Sequence>
    <Sequence from={60} durationInFrames={120}>
      <Turntable />
    </Sequence>
    <Sequence from={180} durationInFrames={60}>
      <Macro />
    </Sequence>
    <Sequence from={240} durationInFrames={60}>
      <EndCard />
    </Sequence>
    <Grain opacity={0.08} />
    {muted ? null : <Audio src={staticFile("showcase/halden/soundtrack.wav")} />}
  </AbsoluteFill>
);
