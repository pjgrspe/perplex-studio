import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from "@perplex/frames";
import { StudioFontStyles } from "./fonts";
import { SlideRenderer } from "./SlideRenderer";
import type { BrandTokens, ReelCampaignProps, SingleSlideProps, SlideData } from "./types";

export const DEFAULT_BRAND_TOKENS: BrandTokens = {
  // Neutral preview defaults for previews only; real renders always pass the user's brand.tokens.json.
  brandName: "Example Studio",
  wordmark: "EXAMPLE STUDIO",
  manifesto: "MAKE THE REAL THING",
  catalogCode: "VOL. 01",
  handle: "@examplestudio",
  aesthetic: "monochrome-editorial-demo",
  palette: {
    paper: "#F7F7F5",
    ink: "#111111",
    accent: "#2F5BEA",
    surface: "#FFFFFF",
    muted: "#767672",
    darkSurface: "#121213",
    border: "#D9D8D2",
    darkBorder: "#262629",
  },
  typography: {
    display: "'Inter Tight', sans-serif",
    editorial: "'Instrument Serif', Georgia, serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  rules: {
    oneAccentWordOnly: true,
    grainOpacity: 0.045,
    logoPosition: "top-center",
    banEmDash: true,
    maxWordsPerHeadline: 9,
    maxWordsPerSlideBody: 28,
    bannedPhrases: [],
  },
  funnel: {
    defaultPsLine: "P.S. check your DM requests",
    followLeft: "EXAMPLE STUDIO",
    followRight: "FOLLOW FOR MORE",
  },
};

export const DEFAULT_SLIDE: SlideData = {
  index: 1,
  id: "cover",
  template: "cover-hook",
  theme: "dark",
  eyebrow: "CLAUDE CODE · GEMINI · CODEX",
  pills: ["Strategy", "Brand File", "PERPLEX Render"],
  headline: "How to build a content team in code",
  accentWord: "code",
  body: "One brand file. Five agent roles. Zero generic AI slop.",
  swipeLabel: "\"SWIPE\" ->",
};

export const PerplexSlideCard: React.FC<SingleSlideProps> = ({
  brand,
  navTabs,
  slide,
}) => {
  return (
    <>
      <StudioFontStyles />
      <SlideRenderer brand={brand} navTabs={navTabs} slide={slide} isReel={false} />
    </>
  );
};

export const PerplexReel9x16: React.FC<ReelCampaignProps> = ({
  brand,
  navTabs,
  slides,
  framesPerSlide,
  audioSrc,
}) => {
  const frame = useCurrentFrame();
  const totalFrames = Math.max(1, slides.length * framesPerSlide);
  const overallProgress = interpolate(frame, [0, totalFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: brand.palette.ink }}>
      <StudioFontStyles />
      {audioSrc ? <Audio src={staticFile(audioSrc.replace(/^\/+/, "").replace(/^public\//, ""))} /> : null}
      {slides.map((slide, idx) => (
        <Sequence
          key={slide.id}
          from={idx * framesPerSlide}
          durationInFrames={framesPerSlide}
        >
          <SlideRenderer
            brand={brand}
            navTabs={navTabs}
            slide={slide}
            isReel
          />
        </Sequence>
      ))}

      {/* Minimal razor-thin monochrome reel progress hairline */}
      <div
        style={{
          position: "absolute",
          top: 14,
          left: 36,
          right: 36,
          height: 3,
          background: "rgba(247,247,245,0.22)",
          overflow: "hidden",
          zIndex: 60,
        }}
      >
        <div
          style={{
            width: `${overallProgress}%`,
            height: "100%",
            background: "#FFFFFF",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
