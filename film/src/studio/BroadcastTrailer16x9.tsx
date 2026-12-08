import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "@perplex/frames";
import { StudioFontStyles } from "./fonts";
import type { BrandTokens } from "./types";

export type EnergyDial = "editorial" | "commercial" | "kinetic" | "tactile" | "hardware";

export interface TrailerSpecItem {
  label: string;
  value: string;
  detail: string;
}

export interface BroadcastTrailerProps extends Record<string, unknown> {
  brand: BrandTokens;
  energyDial: EnergyDial;
  productName: string;
  catalogTag: string;
  hookEyebrow: string;
  hookHeadline: string;
  hookAccentWord: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage?: string;
  specsEyebrow: string;
  specs: TrailerSpecItem[];
  ctaHeadline: string;
  ctaSubline: string;
  ctaBadge: string;
  audioSrc?: string;
  audioRms?: number[];
}

const SPRING_BY_DIAL: Record<EnergyDial, { mass: number; stiffness: number; damping: number }> = {
  editorial: { mass: 1.2, stiffness: 120, damping: 24 },
  commercial: { mass: 0.8, stiffness: 220, damping: 26 },
  kinetic: { mass: 0.6, stiffness: 320, damping: 22 },
  tactile: { mass: 1.0, stiffness: 160, damping: 22 },
  hardware: { mass: 0.5, stiffness: 380, damping: 32 },
};

export const DEFAULT_BROADCAST_TRAILER_PROPS: BroadcastTrailerProps = {
  brand: {
    brandName: "KINETIC LABS",
    wordmark: "KINETIC LABS",
    handle: "@kineticlabs",
    aesthetic: "brutalist-hardware",
    palette: {
      paper: "#F3F2EE",
      ink: "#0C0D10",
      accent: "#D9480F",
      surface: "#FFFFFF",
      muted: "#8C919B",
      darkSurface: "#14161B",
      border: "#DCDAD3",
      darkBorder: "#262932",
    },
    typography: {
      display: "'Inter Tight', sans-serif",
      editorial: "'Instrument Serif', Georgia, serif",
      sans: "'Inter', sans-serif",
      mono: "'IBM Plex Mono', monospace",
    },
    rules: {
      oneAccentWordOnly: true,
      grainOpacity: 0.035,
      logoPosition: "top-left",
      banEmDash: true,
      maxWordsPerHeadline: 9,
      maxWordsPerSlideBody: 28,
      bannedPhrases: [],
    },
    visualAnchor: {
      stylePrefix: "Industrial studio hardware photography",
      photoFilter: "contrast(1.06)",
    },
    funnel: {
      defaultPsLine: "Batch 01 reservations open Friday",
      followLeft: "KINETIC LABS",
      followRight: "SYNTH 01",
    },
  },
  energyDial: "hardware",
  productName: "Synth 01",
  catalogTag: "SPEC 001 // BATCH 01",
  hookEyebrow: "KINETIC LABS // FIELD INSTRUMENT",
  hookHeadline: "Machined. Not",
  hookAccentWord: "molded.",
  heroTitle: "Synth 01",
  heroSubtitle: "Bead-blasted unibody aluminum. Sixteen discrete analog voices. Zero plastic shortcuts.",
  specsEyebrow: "ENGINEERED FOR THE PURIST",
  specs: [
    { label: "01 / CHASSIS", value: "0.02mm", detail: "5-axis CNC milled 6061 aluminum enclosure" },
    { label: "02 / ENGINE", value: "16-VOICE", detail: "True polyphonic analog filter architecture" },
    { label: "03 / WEIGHT", value: "640g", detail: "Weighted steel encoders with zero play" },
  ],
  ctaHeadline: "Synth 01.",
  ctaSubline: "First 250 serialized units open Friday.",
  ctaBadge: "RESERVE BATCH 01 ->",
};

function getRms(rmsArr: number[] | undefined, globalFrame: number): number {
  if (!Array.isArray(rmsArr) || rmsArr.length === 0) return 0;
  const idx = Math.max(0, Math.min(rmsArr.length - 1, Math.floor(globalFrame)));
  return Number(rmsArr[idx] || 0);
}

const SubtleGrainAndGrid: React.FC<{ color: string; opacity: number }> = ({ color, opacity }) => (
  <>
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
        backgroundSize: "120px 120px",
        opacity: 0.05,
        pointerEvents: "none",
      }}
    />
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity,
        backgroundImage:
          "radial-gradient(rgba(255,255,255,0.6) 0.5px, transparent 0.5px)",
        backgroundSize: "4px 4px",
        pointerEvents: "none",
      }}
    />
  </>
);

const TopChrome: React.FC<{ brand: BrandTokens; catalogTag: string; beatIndex: string }> = ({
  brand,
  catalogTag,
  beatIndex,
}) => (
  <div
    style={{
      position: "absolute",
      top: 48,
      left: 72,
      right: 72,
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      fontFamily: brand.typography.mono,
      fontSize: 16,
      letterSpacing: "0.18em",
      textTransform: "uppercase",
      color: brand.palette.muted,
      zIndex: 10,
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <span
        style={{
          width: 10,
          height: 10,
          backgroundColor: brand.palette.accent,
          display: "inline-block",
        }}
      />
      <span style={{ color: brand.palette.paper, fontWeight: 600 }}>
        {brand.wordmark || brand.brandName.toUpperCase()}
      </span>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
      <span>{catalogTag}</span>
      <span style={{ color: brand.palette.paper }}>{beatIndex}</span>
    </div>
  </div>
);

export const BroadcastTrailer16x9: React.FC<BroadcastTrailerProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { brand, energyDial, audioSrc, audioRms } = props;
  const springCfg = SPRING_BY_DIAL[energyDial] || SPRING_BY_DIAL.hardware;
  const rms = getRms(audioRms, frame);

  // Beat durations at 30fps (15.0s = 450 frames):
  // Scene 1: 0..90 (3.0s) — 3-frame dip-to-canvas exit (87..90) so zero crossfade mud
  // Scene 2: 90..210 (4.0s) — Hero product reveal with specular sweep & RMS glow breathing
  // Scene 3: 210..330 (4.0s) — 3-spec precision grid staggered on exact beats
  // Scene 4: 330..450 (4.0s) — Clean settled CTA payoff hold

  const s1Exit = interpolate(frame, [83, 88], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s2Exit = interpolate(frame, [203, 208], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s3Exit = interpolate(frame, [323, 328], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const beatIndex =
    frame < 90 ? "01 / 04" : frame < 210 ? "02 / 04" : frame < 330 ? "03 / 04" : "04 / 04";

  return (
    <AbsoluteFill
      style={{
        backgroundColor: brand.palette.ink,
        color: brand.palette.paper,
        fontFamily: brand.typography.sans,
        overflow: "hidden",
      }}
    >
      <StudioFontStyles />
      {audioSrc ? <Audio src={staticFile(audioSrc)} /> : null}

      {/* Subtle audio-reactive radial studio glow (zero cheesy equalizer bars) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% 45%, ${brand.palette.accent} 0%, transparent 62%)`,
          opacity: 0.06 + rms * 0.10,
          pointerEvents: "none",
        }}
      />

      <SubtleGrainAndGrid color={brand.palette.paper} opacity={brand.rules.grainOpacity || 0.03} />
      <TopChrome brand={brand} catalogTag={props.catalogTag} beatIndex={beatIndex} />

      {/* SCENE 1: HOOK (0..90f, 3.0s) */}
      <Sequence from={0} durationInFrames={90}>
        {(() => {
          const local = frame;
          const enter = spring({ frame: local, fps, config: springCfg });
          const y = interpolate(enter, [0, 1], [56, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const ruleW = interpolate(enter, [0, 1], [0, 160], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <AbsoluteFill
              style={{
                justifyContent: "center",
                padding: "0 112px",
                opacity: s1Exit,
              }}
            >
              <div
                style={{
                  fontFamily: brand.typography.mono,
                  fontSize: 18,
                  letterSpacing: "0.22em",
                  textTransform: "uppercase",
                  color: brand.palette.accent,
                  marginBottom: 24,
                  opacity: enter,
                }}
              >
                {props.hookEyebrow}
              </div>
              <div style={{ overflow: "hidden" }}>
                <div
                  style={{
                    transform: `translateY(${y}px)`,
                    fontFamily: brand.typography.display,
                    fontSize: 146,
                    fontWeight: 700,
                    lineHeight: 0.94,
                    letterSpacing: "-0.04em",
                    color: brand.palette.paper,
                  }}
                >
                  {props.hookHeadline}{" "}
                  <span style={{ color: brand.palette.accent }}>{props.hookAccentWord}</span>
                </div>
              </div>
              <div
                style={{
                  marginTop: 42,
                  height: 3,
                  width: ruleW,
                  backgroundColor: brand.palette.accent,
                }}
              />
            </AbsoluteFill>
          );
        })()}
      </Sequence>

      {/* SCENE 2: HERO PRODUCT REVEAL (90..210f, 4.0s) */}
      <Sequence from={90} durationInFrames={120}>
        {(() => {
          const local = frame - 90;
          const enter = spring({ frame: local, fps, config: springCfg });
          const textEnter = spring({ frame: Math.max(0, local - 6), fps, config: springCfg });
          const kenBurns = interpolate(local, [0, 120], [1.0, 1.055], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const sweepX = interpolate(local, [12, 72], [-420, 1180], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const cardPresence = 1 + rms * 0.012;
          return (
            <AbsoluteFill
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                padding: "120px 72px 72px",
                gap: 64,
                opacity: s2Exit,
              }}
            >
              {/* Left 56%: Framed Physical Hardware Hero */}
              <div
                style={{
                  flex: "0 0 56%",
                  height: "100%",
                  position: "relative",
                  overflow: "hidden",
                  border: `1px solid ${brand.palette.darkBorder}`,
                  backgroundColor: brand.palette.darkSurface,
                  transform: `scale(${interpolate(enter, [0, 1], [0.96, 1]) * cardPresence})`,
                  opacity: enter,
                }}
              >
                {props.heroImage ? (
                  <Img
                    src={staticFile(props.heroImage)}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      transform: `scale(${kenBurns})`,
                      filter: brand.visualAnchor?.photoFilter || "none",
                    }}
                  />
                ) : null}
                {/* Controlled Studio Specular Sweep */}
                <div
                  style={{
                    position: "absolute",
                    top: -80,
                    bottom: -80,
                    left: sweepX,
                    width: 220,
                    transform: "skewX(-18deg)",
                    background:
                      "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.14) 50%, transparent 100%)",
                    pointerEvents: "none",
                  }}
                />
              </div>

              {/* Right 44%: Sharp Product Typography */}
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  transform: `translateY(${interpolate(textEnter, [0, 1], [34, 0])}px)`,
                  opacity: textEnter,
                }}
              >
                <div
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 16,
                    letterSpacing: "0.2em",
                    textTransform: "uppercase",
                    color: brand.palette.accent,
                    marginBottom: 18,
                  }}
                >
                  INTRODUCING
                </div>
                <div
                  style={{
                    fontFamily: brand.typography.display,
                    fontSize: 108,
                    fontWeight: 700,
                    lineHeight: 0.95,
                    letterSpacing: "-0.04em",
                    marginBottom: 28,
                  }}
                >
                  {props.heroTitle}
                </div>
                <div
                  style={{
                    fontSize: 30,
                    lineHeight: 1.4,
                    color: brand.palette.muted,
                    maxWidth: 580,
                  }}
                >
                  {props.heroSubtitle}
                </div>
              </div>
            </AbsoluteFill>
          );
        })()}
      </Sequence>

      {/* SCENE 3: 3-SPEC PRECISION PROOF (210..330f, 4.0s) */}
      <Sequence from={210} durationInFrames={120}>
        {(() => {
          const local = frame - 210;
          const headEnter = spring({ frame: local, fps, config: springCfg });
          return (
            <AbsoluteFill
              style={{
                justifyContent: "center",
                padding: "110px 72px 72px",
                opacity: s3Exit,
              }}
            >
              <div
                style={{
                  fontFamily: brand.typography.mono,
                  fontSize: 18,
                  letterSpacing: "0.22em",
                  textTransform: "uppercase",
                  color: brand.palette.accent,
                  marginBottom: 42,
                  opacity: headEnter,
                }}
              >
                {props.specsEyebrow}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 32,
                }}
              >
                {props.specs.slice(0, 3).map((spec, idx) => {
                  // Stagger by 12 frames (~0.4s) so each card snaps cleanly on beat
                  const cardSpring = spring({
                    frame: Math.max(0, local - idx * 12),
                    fps,
                    config: springCfg,
                  });
                  const cy = interpolate(cardSpring, [0, 1], [44, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  });
                  return (
                    <div
                      key={spec.label}
                      style={{
                        borderTop: `2px solid ${idx === 0 ? brand.palette.accent : brand.palette.darkBorder}`,
                        backgroundColor: brand.palette.darkSurface,
                        padding: "36px 34px 40px",
                        transform: `translateY(${cy}px)`,
                        opacity: cardSpring,
                      }}
                    >
                      <div
                        style={{
                          fontFamily: brand.typography.mono,
                          fontSize: 15,
                          letterSpacing: "0.18em",
                          color: brand.palette.muted,
                          marginBottom: 26,
                        }}
                      >
                        {spec.label}
                      </div>
                      <div
                        style={{
                          fontFamily: brand.typography.display,
                          fontSize: 78,
                          fontWeight: 700,
                          letterSpacing: "-0.04em",
                          lineHeight: 1.0,
                          color: idx === 0 ? brand.palette.accent : brand.palette.paper,
                          marginBottom: 20,
                        }}
                      >
                        {spec.value}
                      </div>
                      <div
                        style={{
                          fontSize: 23,
                          lineHeight: 1.4,
                          color: brand.palette.muted,
                        }}
                      >
                        {spec.detail}
                      </div>
                    </div>
                  );
                })}
              </div>
            </AbsoluteFill>
          );
        })()}
      </Sequence>

      {/* SCENE 4: SETTLED BRAND PAYOFF & CTA (330..450f, 4.0s) */}
      <Sequence from={330} durationInFrames={120}>
        {(() => {
          const local = frame - 330;
          const enter = spring({ frame: local, fps, config: springCfg });
          const badgeEnter = spring({ frame: Math.max(0, local - 10), fps, config: springCfg });
          const y = interpolate(enter, [0, 1], [40, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <AbsoluteFill
              style={{
                justifyContent: "center",
                alignItems: "center",
                textAlign: "center",
                padding: "0 120px",
              }}
            >
              <div
                style={{
                  fontFamily: brand.typography.mono,
                  fontSize: 18,
                  letterSpacing: "0.24em",
                  textTransform: "uppercase",
                  color: brand.palette.muted,
                  marginBottom: 22,
                  opacity: enter,
                }}
              >
                {brand.wordmark || brand.brandName.toUpperCase()}
              </div>
              <div
                style={{
                  fontFamily: brand.typography.display,
                  fontSize: 148,
                  fontWeight: 700,
                  letterSpacing: "-0.045em",
                  lineHeight: 0.96,
                  transform: `translateY(${y}px)`,
                  opacity: enter,
                }}
              >
                {props.ctaHeadline}
              </div>
              <div
                style={{
                  marginTop: 26,
                  fontSize: 30,
                  color: brand.palette.muted,
                  opacity: enter,
                }}
              >
                {props.ctaSubline}
              </div>
              <div
                style={{
                  marginTop: 48,
                  padding: "20px 44px",
                  backgroundColor: brand.palette.accent,
                  color: "#FFFFFF",
                  fontFamily: brand.typography.mono,
                  fontSize: 20,
                  fontWeight: 600,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  transform: `scale(${interpolate(badgeEnter, [0, 1], [0.92, 1]) * (1 + rms * 0.015)})`,
                  opacity: badgeEnter,
                }}
              >
                {props.ctaBadge}
              </div>
            </AbsoluteFill>
          );
        })()}
      </Sequence>
    </AbsoluteFill>
  );
};
