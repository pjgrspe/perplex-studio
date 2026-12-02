import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { SlideRenderer } from "./SlideRenderer";
import type { BrandTokens, ReelCampaignProps, SingleSlideProps, SlideData } from "./types";

export const DEFAULT_BRAND_TOKENS: BrandTokens = {
  brandName: "PERPLEX Studios",
  wordmark: "PERPLEX STUDIOS",
  handle: "@perplexstudios",
  palette: {
    paper: "#E8E4DC",
    ink: "#111113",
    accent: "#FF4D1C",
    surface: "#F5F2EC",
    muted: "#5E5B55",
    darkSurface: "#1A1A1F",
    border: "#D3CEC3",
    darkBorder: "#2A2A32",
  },
  typography: {
    display: "Georgia, 'Instrument Serif', 'Times New Roman', serif",
    sans: "'Segoe UI', 'Inter', system-ui, -apple-system, sans-serif",
    mono: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
  },
  rules: {
    oneAccentWordOnly: true,
    grainOpacity: 0.055,
    logoPosition: "top-center",
    banEmDash: true,
    maxWordsPerHeadline: 9,
    maxWordsPerSlideBody: 28,
    bannedPhrases: [],
  },
  funnel: {
    defaultPsLine: "P.S. check your DM requests",
    followLeft: "FOLLOW",
    followRight: "FOR MORE",
  },
};

export const DEFAULT_SLIDE: SlideData = {
  index: 1,
  id: "cover",
  template: "cover-hook",
  theme: "dark",
  eyebrow: "CROSS-AGENT SKILL KIT",
  pills: ["Strategy", "Copy", "Remotion"],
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

      {/* Top segmented reel story progress bar */}
      <div
        style={{
          position: "absolute",
          top: 18,
          left: 28,
          right: 28,
          height: 5,
          borderRadius: 999,
          background: "rgba(255,255,255,0.22)",
          overflow: "hidden",
          zIndex: 60,
        }}
      >
        <div
          style={{
            width: `${overallProgress}%`,
            height: "100%",
            background: brand.palette.accent,
            borderRadius: 999,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
