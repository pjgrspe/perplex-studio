import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import { FONT, Grain, progress } from "./shared";

/**
 * HALO STATIC — fictional synth-pop duo, single "Somewhere On The Dial" (energy dial: kinetic).
 * One square cover plus a 9:16 lyric reel. The reel runs on a 100 BPM grid (one beat = 18 frames
 * exactly), and every lyric word, halo pulse and flash lands on a beat the score also uses.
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

/** 1.1 -> 1 over the first 7 frames of every beat. */
const punchAt = (frame: number, strength = 0.1) => {
  const into = frame % BEAT;
  return interpolate(into, [0, 7], [1 + strength, 1], { extrapolateRight: "clamp" });
};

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
const Halo: React.FC<{ size: number; x: number; y: number; scale?: number; glow?: number; fill?: number; id: string }> = ({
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

const Sky: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `linear-gradient(180deg, ${H.night} 0%, ${H.plum} 46%, #6B1748 72%, #C2364F 88%, ${H.amber} 100%)`,
    }}
  />
);

// ─────────────────────────────────────────────────────────────── cover (1:1)

export const HaloCover: React.FC = () => {
  const horizon = 690;
  return (
    <AbsoluteFill style={{ background: H.night, overflow: "hidden" }}>
      <Sky />
      {/* the halo sets behind the horizon like a sun */}
      <Halo size={620} x={540} y={horizon - 40} glow={1.2} fill={0.8} id="cover" />
      {/* water: a mirrored, broken reflection */}
      <div style={{ position: "absolute", left: 0, right: 0, top: horizon, bottom: 0, background: `linear-gradient(180deg, #3A0D35 0%, ${H.night} 100%)` }} />
      {Array.from({ length: 14 }, (_, i) => {
        const y = horizon + 14 + i * i * 1.9 + i * 6;
        const w = 520 - i * 30;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              top: y,
              left: 540 - w / 2 + (i % 2 ? 14 : -10),
              width: w,
              height: 3 + i * 0.35,
              background: `linear-gradient(90deg, transparent, ${i < 5 ? H.amber : H.magenta}, transparent)`,
              opacity: 0.75 - i * 0.045,
            }}
          />
        );
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: horizon, height: 2, background: H.cream, opacity: 0.55 }} />
      <Scanlines opacity={0.22} />
      {/* type */}
      <div
        style={{
          position: "absolute",
          left: 64,
          top: 60,
          fontFamily: FONT.display,
          fontWeight: 700,
          fontSize: 44,
          letterSpacing: "0.32em",
          color: H.cream,
        }}
      >
        HALO STATIC
      </div>
      <div style={{ position: "absolute", right: 64, top: 70, fontFamily: FONT.mono, fontSize: 22, color: H.cream, opacity: 0.7 }}>101.7</div>
      <div
        style={{
          position: "absolute",
          left: 60,
          bottom: 66,
          fontFamily: FONT.serif,
          fontStyle: "italic",
          fontSize: 96,
          lineHeight: 0.95,
          color: H.cream,
          letterSpacing: "-0.01em",
        }}
      >
        Somewhere
        <br />
        on the dial
      </div>
      <Grain opacity={0.16} />
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────────────────────── lyric reel (9:16)

/** Karaoke line: every word is dim until its beat, then lit with a glow. */
const KaraokeLine: React.FC<{ words: [string, number][]; size: number; f: number }> = ({ words, size, f }) => (
  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: "0.24em", fontFamily: FONT.serif, fontStyle: "italic", fontSize: size, lineHeight: 1.02 }}>
    {words.map(([w, beat], i) => {
      const lit = progress(f, b(beat), 5);
      return (
        <span
          key={i}
          style={{
            color: lit > 0.5 ? H.cream : H.dim,
            textShadow: lit > 0.5 ? `0 0 ${30 * lit}px rgba(255,61,139,0.85)` : "none",
            transform: `translateY(${(1 - progress(f, b(beat) - 4, 10)) * 30}px)`,
            opacity: progress(f, b(beat) - 6, 8) * 0.6 + 0.4,
            display: "inline-block",
          }}
        >
          {w}
        </span>
      );
    })}
  </div>
);

/** Drop-section word: slams in at its beat, RGB-splits when `glitch`. */
const Slam: React.FC<{ text: string; at: number; f: number; size: number; color: string; glitch?: boolean }> = ({ text, at, f, size, color, glitch }) => {
  const start = b(at);
  if (f < start) return null;
  const into = f - start;
  const s = interpolate(into, [0, 6], [1.18, 1], { extrapolateRight: "clamp" });
  const split = glitch ? interpolate(into, [0, 10], [18, 3], { extrapolateRight: "clamp" }) * (into % 4 < 2 ? 1 : -1) : 0;
  const base: React.CSSProperties = {
    fontFamily: FONT.display,
    fontWeight: 700,
    fontSize: size,
    lineHeight: 0.9,
    letterSpacing: "-0.035em",
    textTransform: "uppercase",
    transform: `scale(${s})`,
    whiteSpace: "nowrap",
  };
  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      {glitch ? (
        <>
          <div style={{ ...base, position: "absolute", left: split, top: 0, color: H.magenta, mixBlendMode: "screen" }}>{text}</div>
          <div style={{ ...base, position: "absolute", left: -split, top: 0, color: "#3AE0FF", mixBlendMode: "screen" }}>{text}</div>
        </>
      ) : null}
      <div style={{ ...base, position: "relative", color }}>{text}</div>
    </div>
  );
};

const Wordmark: React.FC<{ opacity: number; size?: number }> = ({ opacity, size = 40 }) => (
  <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: size, letterSpacing: "0.32em", color: H.cream, opacity, paddingLeft: "0.32em" }}>HALO STATIC</div>
);

export const HaloReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const f = useCurrentFrame();

  // Intro: static clears as the needle tunes in to 101.7 (beats 0-4).
  const tune = progress(f, 6, b(3.4) - 6);
  const mhz = interpolate(tune, [0, 0.55, 0.8, 1], [88.6, 103.4, 100.9, 101.7]);
  const staticAmt = interpolate(f, [0, b(3.5), b(4)], [0.95, 0.5, 0.12], { extrapolateRight: "clamp" });
  // Outro: tune back out into static over the last beat and a half.
  const outro = progress(f, b(22.5), b(1.5));
  const staticFinal = Math.max(f < b(4) ? staticAmt : 0.1, outro * 0.95);
  // Drop flashes on the snare (odd beats) of the drop.
  const beatIdx = Math.floor(f / BEAT);
  const inDrop = f >= b(8) && f < b(16);
  const flash = inDrop && (beatIdx === 11 || beatIdx === 15) ? interpolate(f % BEAT, [0, 8], [1, 0], { extrapolateRight: "clamp" }) : 0;

  const verse = f >= b(4) && f < b(8);
  const cover = f >= b(16) && f < b(20);
  const end = f >= b(20);

  // Halo: small and breathing in the verse, full size and punching in the drop.
  const haloSize = interpolate(f, [b(3), b(4), b(7.6), b(8)], [380, 520, 560, 900], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const haloPunch = inDrop ? punchAt(f, 0.07) : 1 + Math.sin(f / 9) * 0.015;

  return (
    <AbsoluteFill style={{ background: H.night, overflow: "hidden" }}>
      <Sky />
      {!cover ? (
        <Halo size={haloSize} x={540} y={inDrop ? 960 : 820} scale={haloPunch} glow={inDrop ? 1.4 : 1} fill={inDrop ? 0.18 : 0.3} id="reel" />
      ) : null}
      {flash > 0 ? <AbsoluteFill style={{ background: H.magenta, opacity: flash * 0.85, mixBlendMode: "screen" }} /> : null}

      {/* INTRO */}
      {f < b(4) ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div style={{ position: "absolute", top: 1360, left: 120 }}>
            <Dial mhz={mhz} width={840} />
          </div>
          <div style={{ position: "absolute", top: 1500, width: "100%", textAlign: "center", fontFamily: FONT.mono, fontSize: 30, color: H.cream, opacity: progress(f, b(3.3), 6) }}>
            101.7 FM
          </div>
          <div style={{ position: "absolute", top: 300, opacity: f >= b(2) ? (f < b(2) + 10 && f % 3 === 0 ? 0.2 : 1) : 0 }}>
            <Wordmark opacity={1} size={46} />
          </div>
        </AbsoluteFill>
      ) : null}

      {/* VERSE: karaoke over the small halo */}
      {verse ? (
        <AbsoluteFill style={{ alignItems: "center", paddingLeft: 90, paddingRight: 90 }}>
          <div style={{ position: "absolute", top: 1180, left: 90, right: 90 }}>
            <KaraokeLine f={f} size={118} words={[["I", 4], ["keep", 4.5], ["you", 5]]} />
            <KaraokeLine f={f} size={118} words={[["somewhere", 6]]} />
            <KaraokeLine f={f} size={118} words={[["on", 6.75], ["the", 7], ["dial", 7.25]]} />
          </div>
          <div style={{ position: "absolute", top: 220 }}>
            <Wordmark opacity={0.8} size={32} />
          </div>
        </AbsoluteFill>
      ) : null}

      {/* DROP: one or two words per beat, slammed */}
      {inDrop ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10 }}>
          {f < b(12) ? (
            <>
              <Slam text="Between" at={8} f={f} size={170} color={H.cream} />
              <Slam text="two" at={9} f={f} size={170} color={H.amber} />
              <Slam text="stations" at={10} f={f} size={170} color={H.cream} />
            </>
          ) : (
            <>
              <Slam text="Where the" at={12} f={f} size={124} color={H.cream} />
              <Slam text="static" at={13} f={f} size={224} color={H.cream} glitch />
              <Slam text="sings" at={14} f={f} size={170} color={H.amber} />
            </>
          )}
        </AbsoluteFill>
      ) : null}

      {/* COVER: the square art drops in */}
      {cover ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", background: H.night }}>
          <div style={{ position: "absolute", top: 330, fontFamily: FONT.mono, fontSize: 28, letterSpacing: "0.2em", color: H.cream, opacity: progress(f, b(16), 10) * 0.75 }}>
            NEW SINGLE
          </div>
          <div
            style={{
              width: 1080,
              height: 1080,
              transform: `scale(${0.82 * interpolate(progress(f, b(16), 16), [0, 1], [0.86, 1])}) rotate(${interpolate(progress(f, b(16), 30), [0, 1], [-4, 0])}deg)`,
              boxShadow: "0 40px 120px rgba(255,61,139,0.35)",
              opacity: progress(f, b(16), 6),
              overflow: "hidden",
            }}
          >
            <HaloCover />
          </div>
          <div style={{ position: "absolute", top: 1490, display: "flex", gap: 14, opacity: progress(f, b(18), 8) }}>
            {["Stream", "Vinyl", "Tour"].map((t, i) => (
              <div
                key={t}
                style={{
                  fontFamily: FONT.sans,
                  fontWeight: 500,
                  fontSize: 28,
                  color: i === 0 ? H.night : H.cream,
                  background: i === 0 ? H.cream : "transparent",
                  border: `2px solid ${H.cream}`,
                  borderRadius: 999,
                  padding: "14px 30px",
                  transform: `translateY(${(1 - progress(f, b(18) + i * 3, 10)) * 30}px)`,
                }}
              >
                {t}
              </div>
            ))}
          </div>
        </AbsoluteFill>
      ) : null}

      {/* END */}
      {end ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
          <div style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: 128, lineHeight: 0.98, color: H.cream, textAlign: "center", marginTop: -120 }}>
            <div style={{ transform: `translateY(${(1 - progress(f, b(20), 14)) * 40}px)`, opacity: progress(f, b(20), 10) }}>Somewhere</div>
            <div style={{ transform: `translateY(${(1 - progress(f, b(20.5), 14)) * 40}px)`, opacity: progress(f, b(20.5), 10) }}>on the dial</div>
          </div>
          <div
            style={{
              marginTop: 60,
              fontFamily: FONT.display,
              fontWeight: 700,
              fontSize: 64,
              color: H.night,
              background: H.amber,
              padding: "10px 28px 14px",
              transform: `scale(${f >= b(21) ? interpolate(f - b(21), [0, 7], [1.12, 1], { extrapolateRight: "clamp" }) : 0})`,
            }}
          >
            Out Friday
          </div>
          <div style={{ position: "absolute", bottom: 220 }}>
            <Wordmark opacity={progress(f, b(21.5), 10)} size={36} />
          </div>
        </AbsoluteFill>
      ) : null}

      <Static opacity={staticFinal} id="reel-static" />
      <Scanlines opacity={0.2} />
      <Grain opacity={0.14} />
      {muted ? null : <Audio src={staticFile("showcase/halo/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};
