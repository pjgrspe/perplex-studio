import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { SlideRenderer } from "./SlideRenderer";
import type { BrandTokens, ReelCampaignProps, SingleSlideProps, SlideData } from "./types";

export const DEFAULT_BRAND_TOKENS: BrandTokens = {
  brandName: "PERPLEX Studios",
  wordmark: "PERPLEX STUDIOS™",
  manifesto: "DISRUPT THE ORDINARY.",
  catalogCode: "CAT. 001 / © 2026",
  handle: "@perplexstudios",
  tickerText:
    "PERPLEX STUDIOS™ /// DISRUPT THE ORDINARY /// CLAUDE CODE /// GEMINI /// CODEX /// CURSOR",
  aesthetic: "perplex-streetwear-swiss-print",
  palette: {
    paper: "#ECE9E1",
    ink: "#111111",
    accent: "#FF3B1D",
    spotCyan: "#1D8FE1",
    surface: "#F7F5EF",
    muted: "#55524B",
    darkSurface: "#18181A",
    border: "#111111",
    darkBorder: "#2E2E32",
  },
  typography: {
    display: "'Arial Black', 'Helvetica Neue', 'Impact', 'Segoe UI', sans-serif",
    sans: "'Helvetica Neue', 'Inter', 'Segoe UI', Arial, sans-serif",
    mono: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
  },
  rules: {
    oneAccentWordOnly: true,
    grainOpacity: 0.075,
    logoPosition: "top-center",
    banEmDash: true,
    maxWordsPerHeadline: 9,
    maxWordsPerSlideBody: 28,
    bannedPhrases: [],
  },
  funnel: {
    defaultPsLine: "P.S. check your DM requests",
    followLeft: "PERPLEX THE WORLD™",
    followRight: "FOLLOW FOR MORE",
  },
};

export const DEFAULT_SLIDE: SlideData = {
  index: 1,
  id: "cover",
  template: "cover-hook",
  theme: "dark",
  eyebrow: "CLAUDE CODE · GEMINI · CODEX",
  pills: ["Strategy", "Brand File", "Remotion"],
  headline: "How to build a content team in code",
  accentWord: "code",
  body: "One brand file. Five agent roles. Zero generic AI slop.",
  swipeLabel: "SWIPE ->",
};

export const PerplexSlideCard: React.FC<SingleSlideProps> = ({
  brand,
  navTabs,
  slide,
}) => {
  return <SlideRenderer brand={brand} navTabs={navTabs} slide={slide} isReel={false} />;
};

export const PerplexReel9x16: React.FC<ReelCampaignProps> = ({
  brand,
  navTabs,
  slides,
  framesPerSlide,
}) => {
  const frame = useCurrentFrame();
  const totalFrames = Math.max(1, slides.length * framesPerSlide);
  const overallProgress = interpolate(frame, [0, totalFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: brand.palette.ink }}>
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

      {/* Sharp brutalist progress rail */}
      <div
        style={{
          position: "absolute",
          top: 12,
          left: 24,
          right: 24,
          height: 6,
          background: "rgba(247,245,239,0.22)",
          overflow: "hidden",
          zIndex: 60,
        }}
      >
        <div
          style={{
            width: `${overallProgress}%`,
            height: "100%",
            background: brand.palette.accent,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
