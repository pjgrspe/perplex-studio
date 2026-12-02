import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { BrandTokens } from "./types";

/**
 * Fine 35mm silver-gelatin monochrome film grain (subtle gallery texture)
 */
export const FilmGrain: React.FC<{ opacity: number }> = ({ opacity }) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 4) % 10;

  return (
    <svg
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        opacity,
        mixBlendMode: "overlay",
        zIndex: 50,
      }}
    >
      <filter id={`perplex-grain-${seed}`}>
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.82"
          numOctaves="2"
          seed={seed + 1}
          stitchTiles="stitch"
        />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#perplex-grain-${seed})`} />
    </svg>
  );
};

/**
 * Official PERPLEX logo (strictly monochrome ink or chalk light — zero orange)
 */
export const PerplexGlobeMark: React.FC<{
  width?: number;
  variant?: "ink" | "light";
}> = ({ width = 128, variant = "ink" }) => {
  const fileMap = {
    ink: "brand/perplex-logo-ink.png",
    light: "brand/perplex-logo-light.png",
  } as const;

  return (
    <Img
      src={staticFile(fileMap[variant])}
      style={{
        width,
        height: "auto",
        display: "block",
        flexShrink: 0,
      }}
    />
  );
};

/**
 * Subtle Off-White monochrome 45-degree architectural diagonal stripe micro-trim
 */
export const DiagonalRunwayTrim: React.FC<{
  width?: number;
  height?: number;
  dark?: boolean;
}> = ({ width = 88, height = 8, dark = false }) => {
  const stripe = dark ? "rgba(247, 247, 245, 0.78)" : "#0A0A0A";
  return (
    <div
      style={{
        width,
        height,
        backgroundImage: `repeating-linear-gradient(-45deg, ${stripe} 0px, ${stripe} 5px, transparent 5px, transparent 11px)`,
        flexShrink: 0,
      }}
    />
  );
};

/**
 * Architectural corner registration crosshair (+)
 */
export const Crosshair: React.FC<{ color: string }> = ({ color }) => (
  <span
    style={{
      fontFamily: "monospace",
      fontSize: 16,
      lineHeight: 1,
      color,
      opacity: 0.45,
      userSelect: "none",
    }}
  >
    +
  </span>
);

/**
 * Whisper-quiet high-fashion streetwear top bar (Stussy / MN+LA / Off-White restraint)
 */
export const GalleryHeader: React.FC<{
  brand: BrandTokens;
  dark: boolean;
  slideIndexLabel?: string;
}> = ({ brand, dark, slideIndexLabel }) => {
  const fg = dark ? "#F7F7F5" : brand.palette.ink;
  const muted = dark ? "rgba(247, 247, 245, 0.56)" : brand.palette.muted;
  const rule = dark ? "rgba(247, 247, 245, 0.16)" : brand.palette.border;

  return (
    <div
      style={{
        position: "absolute",
        top: 40,
        left: 56,
        right: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: 18,
        borderBottom: `1px solid ${rule}`,
        zIndex: 30,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Crosshair color={fg} />
        <span
          style={{
            fontFamily: brand.typography.mono,
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: "0.14em",
            color: muted,
            textTransform: "uppercase",
          }}
        >
          {brand.catalogCode ?? "CAT. 001 / ©2026"}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <PerplexGlobeMark width={58} variant={dark ? "light" : "ink"} />
        <span
          style={{
            fontFamily: brand.typography.sans,
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.22em",
            color: fg,
            textTransform: "uppercase",
          }}
        >
          {brand.wordmark}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span
          style={{
            fontFamily: brand.typography.mono,
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: "0.14em",
            color: fg,
          }}
        >
          {slideIndexLabel ?? "01 / 07"}
        </span>
        <Crosshair color={fg} />
      </div>
    </div>
  );
};

/**
 * Surgical woven-label / Off-White zip-tie micro-tag (<2% crimson hit)
 */
export const WovenZipTag: React.FC<{
  text: string;
  brand: BrandTokens;
  accent?: boolean;
  dark?: boolean;
  delay?: number;
}> = ({ text, brand, accent = false, dark = false, delay = 8 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 20, stiffness: 200 },
  });

  const bg = accent
    ? brand.palette.accent
    : dark
      ? "rgba(247,247,245,0.08)"
      : "#FFFFFF";
  const fg = accent ? "#FFFFFF" : dark ? "#F7F7F5" : brand.palette.ink;
  const border = accent
    ? brand.palette.accent
    : dark
      ? "rgba(247,247,245,0.22)"
      : brand.palette.border;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 13px",
        background: bg,
        border: `1px solid ${border}`,
        color: fg,
        fontFamily: brand.typography.mono,
        fontSize: 14,
        fontWeight: 700,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [6, 0])}px)`,
      }}
    >
      {!accent && (
        <span
          style={{
            width: 6,
            height: 6,
            background: brand.palette.accent,
            display: "inline-block",
          }}
        />
      )}
      {text}
    </div>
  );
};

/**
 * Minimal MN+LA-style 1px boxed official logo colophon (top-right on teaching slides)
 */
export const HouseColophon: React.FC<{
  stepIndex: number;
  brand: BrandTokens;
}> = ({ stepIndex, brand }) => {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: 8,
        flexShrink: 0,
      }}
    >
      <div
        style={{
          padding: "11px 16px",
          border: `1px solid ${brand.palette.ink}`,
          background: brand.palette.surface,
        }}
      >
        <PerplexGlobeMark width={96} variant="ink" />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span
          style={{
            width: 5,
            height: 5,
            background: brand.palette.accent,
            display: "inline-block",
          }}
        />
        <span
          style={{
            fontFamily: brand.typography.mono,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.16em",
            color: brand.palette.muted,
            textTransform: "uppercase",
          }}
        >
          SPEC // 0{stepIndex}
        </span>
      </div>
    </div>
  );
};

/**
 * Deadpan tight Helvetica grotesque headline with Virgil Abloh conceptual quotation option
 */
export const HeadlineText: React.FC<{
  headline: string;
  accentWord?: string;
  brand: BrandTokens;
  color: string;
  fontSize: number;
  lineHeight?: number;
  uppercase?: boolean;
  quoteAccent?: boolean;
  weight?: number;
}> = ({
  headline,
  accentWord,
  brand,
  color,
  fontSize,
  lineHeight = 0.94,
  uppercase = true,
  quoteAccent = true,
  weight = 600,
}) => {
  const baseStyle: React.CSSProperties = {
    fontFamily: brand.typography.display,
    fontSize,
    fontWeight: weight,
    lineHeight,
    letterSpacing: "-0.032em",
    color,
    margin: 0,
    textTransform: uppercase ? "uppercase" : "none",
  };

  if (!accentWord || !headline.includes(accentWord)) {
    return <h1 style={baseStyle}>{headline}</h1>;
  }

  const idx = headline.indexOf(accentWord);
  const before = headline.slice(0, idx);
  const after = headline.slice(idx + accentWord.length);

  return (
    <h1 style={baseStyle}>
      {before}
      <span style={{ color }}>
        {quoteAccent ? (
          <>
            <span style={{ color: brand.palette.accent }}>&ldquo;</span>
            {accentWord}
            <span style={{ color: brand.palette.accent }}>&rdquo;</span>
          </>
        ) : (
          accentWord
        )}
      </span>
      {after}
    </h1>
  );
};

export const BodyText: React.FC<{
  body: string;
  boldPhrase?: string;
  brand: BrandTokens;
  color: string;
  fontSize?: number;
}> = ({ body, boldPhrase, brand, color, fontSize = 25 }) => {
  const baseStyle: React.CSSProperties = {
    fontFamily: brand.typography.sans,
    fontSize,
    lineHeight: 1.48,
    fontWeight: 400,
    color,
    margin: 0,
    letterSpacing: "-0.012em",
  };

  if (!boldPhrase || !body.includes(boldPhrase)) {
    return <p style={baseStyle}>{body}</p>;
  }

  const idx = body.indexOf(boldPhrase);
  const before = body.slice(0, idx);
  const after = body.slice(idx + boldPhrase.length);

  return (
    <p style={baseStyle}>
      {before}
      <strong
        style={{
          fontWeight: 600,
          color: brand.palette.ink,
          borderBottom: `1.5px solid ${brand.palette.ink}`,
          paddingBottom: 1,
        }}
      >
        {boldPhrase}
      </strong>
      {after}
    </p>
  );
};

/**
 * Quiet gallery-grade tabular footer nav (Stussy / MN+LA / Off-White)
 */
export const ProgressNavBar: React.FC<{
  tabs: string[];
  activeIndex: number;
  brand: BrandTokens;
  swipeLabel?: string;
}> = ({ tabs, activeIndex, brand, swipeLabel = "\"SWIPE\"" }) => {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 42,
        left: 56,
        right: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderTop: `1px solid ${brand.palette.border}`,
        paddingTop: 20,
        zIndex: 25,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
        {tabs.map((tab, i) => {
          const isActive = i === activeIndex;
          return (
            <div
              key={tab}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                fontFamily: brand.typography.mono,
                fontSize: 14,
                fontWeight: isActive ? 700 : 500,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: isActive ? brand.palette.ink : brand.palette.muted,
                borderBottom: isActive
                  ? `1.5px solid ${brand.palette.ink}`
                  : "1.5px solid transparent",
                paddingBottom: 5,
              }}
            >
              {isActive && (
                <span
                  style={{
                    width: 5,
                    height: 5,
                    background: brand.palette.accent,
                    display: "inline-block",
                  }}
                />
              )}
              0{i + 1} {tab}
            </div>
          );
        })}
      </div>

      <div
        style={{
          fontFamily: brand.typography.mono,
          fontSize: 14,
          fontWeight: 700,
          letterSpacing: "0.14em",
          color: "#FFFFFF",
          background: brand.palette.ink,
          padding: "9px 18px",
          textTransform: "uppercase",
        }}
      >
        {swipeLabel}
      </div>
    </div>
  );
};
