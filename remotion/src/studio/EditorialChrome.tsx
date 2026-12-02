import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { BrandTokens } from "./types";

/**
 * Tactile 35mm / Risograph paper grain with subtle 12fps stop-motion boil
 */
export const FilmGrain: React.FC<{ opacity: number }> = ({ opacity }) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 3) % 12;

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
          baseFrequency="0.86"
          numOctaves="3"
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
 * Signature PERPLEX stretched wireframe oval globe + bold italic P emblem
 * Directly honoring PERPLEX Clothing Co. heritage.
 */
export const PerplexGlobeMark: React.FC<{
  width?: number;
  strokeColor?: string;
  fillBg?: string;
  pColor?: string;
}> = ({
  width = 128,
  strokeColor = "#111111",
  fillBg = "transparent",
  pColor = "#111111",
}) => {
  const height = Math.round(width * 0.48);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 220 106"
      fill="none"
      style={{ display: "block", flexShrink: 0 }}
    >
      {/* Outer stretched oval */}
      <ellipse
        cx="110"
        cy="53"
        rx="102"
        ry="44"
        fill={fillBg}
        stroke={strokeColor}
        strokeWidth="6.5"
      />
      {/* Longitude wireframe curves */}
      <ellipse cx="110" cy="53" rx="68" ry="44" stroke={strokeColor} strokeWidth="5" />
      <ellipse cx="110" cy="53" rx="34" ry="44" stroke={strokeColor} strokeWidth="5" />
      {/* Latitude curves */}
      <line x1="8" y1="53" x2="212" y2="53" stroke={strokeColor} strokeWidth="5.5" />
      <path d="M 24 31 Q 110 43 196 31" stroke={strokeColor} strokeWidth="4.5" fill="none" />
      <path d="M 24 75 Q 110 63 196 75" stroke={strokeColor} strokeWidth="4.5" fill="none" />

      {/* Center crisp badge backing for italic P */}
      <ellipse
        cx="110"
        cy="53"
        rx="32"
        ry="31"
        fill={fillBg === "transparent" ? strokeColor : fillBg}
      />
      <text
        x="108"
        y="71"
        textAnchor="middle"
        fill={fillBg === "transparent" ? "#ECE9E1" : pColor}
        fontFamily="'Arial Black', 'Helvetica Neue', Impact, sans-serif"
        fontSize="54"
        fontWeight="900"
        fontStyle="italic"
      >
        P
      </text>
      <text
        x="209"
        y="99"
        textAnchor="end"
        fill={strokeColor}
        fontFamily="'Helvetica Neue', Arial, sans-serif"
        fontSize="12"
        fontWeight="800"
      >
        TM
      </text>
    </svg>
  );
};

/**
 * Swiss-meets-streetwear top header bar (Catalog code | P-Globe + Wordmark | Slide Index)
 */
export const PosterHeader: React.FC<{
  brand: BrandTokens;
  dark: boolean;
  slideIndexLabel?: string;
}> = ({ brand, dark, slideIndexLabel }) => {
  const fg = dark ? "#F7F5EF" : brand.palette.ink;
  const borderCol = dark ? "rgba(247, 245, 239, 0.25)" : brand.palette.ink;

  return (
    <div
      style={{
        position: "absolute",
        top: 34,
        left: 48,
        right: 48,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: 16,
        borderBottom: `2px solid ${borderCol}`,
        zIndex: 30,
      }}
    >
      <span
        style={{
          fontFamily: brand.typography.mono,
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: "0.08em",
          color: dark ? "rgba(247,245,239,0.72)" : brand.palette.muted,
          textTransform: "uppercase",
        }}
      >
        {brand.catalogCode ?? "CAT. 001 / © 2026"}
      </span>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <PerplexGlobeMark
          width={58}
          strokeColor={fg}
          fillBg={dark ? brand.palette.ink : brand.palette.paper}
          pColor={fg}
        />
        <span
          style={{
            fontFamily: brand.typography.display,
            fontSize: 20,
            fontWeight: 900,
            letterSpacing: "-0.04em",
            color: fg,
            textTransform: "uppercase",
          }}
        >
          {brand.wordmark}
        </span>
      </div>

      <span
        style={{
          fontFamily: brand.typography.mono,
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: "0.08em",
          color: dark ? brand.palette.accent : brand.palette.ink,
        }}
      >
        {slideIndexLabel ?? "ISSUE 01"}
      </span>
    </div>
  );
};

/**
 * Scrolling underground streetwear micro-ticker strip
 */
export const TickerStrip: React.FC<{
  text: string;
  brand: BrandTokens;
  bg?: string;
  color?: string;
  top?: number;
  bottom?: number;
}> = ({ text, brand, bg, color, top, bottom }) => {
  const frame = useCurrentFrame();
  const shift = -((frame * 2.4) % 900);
  const repeated = `${text}   ///   ${text}   ///   ${text}   ///   `;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top,
        bottom,
        height: 36,
        background: bg ?? brand.palette.accent,
        color: color ?? brand.palette.ink,
        display: "flex",
        alignItems: "center",
        overflow: "hidden",
        borderTop: `2px solid ${brand.palette.ink}`,
        borderBottom: `2px solid ${brand.palette.ink}`,
        zIndex: 35,
      }}
    >
      <div
        style={{
          whiteSpace: "nowrap",
          fontFamily: brand.typography.mono,
          fontSize: 15,
          fontWeight: 800,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          transform: `translateX(${shift}px)`,
        }}
      >
        {repeated}
      </div>
    </div>
  );
};

/**
 * High-contrast Risograph / Xerox rectangular ink stamp with crisp pop animation
 */
export const RisographStamp: React.FC<{
  text: string;
  color: string;
  fontFamily: string;
  rotate?: number;
  delay?: number;
  filled?: boolean;
}> = ({ text, color, fontFamily, rotate = -4, delay = 14, filled = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 14, stiffness: 260 },
  });

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "7px 16px",
        border: `3px solid ${color}`,
        background: filled ? color : "transparent",
        color: filled ? "#F7F5EF" : color,
        fontFamily,
        fontSize: 20,
        fontWeight: 800,
        letterSpacing: "0.1em",
        textTransform: "uppercase",
        transform: `rotate(${rotate}deg) scale(${interpolate(pop, [0, 1], [1.28, 1])})`,
        opacity: interpolate(pop, [0, 0.25, 1], [0, 1, 1]),
      }}
    >
      {text}
    </div>
  );
};

/**
 * Heavy brutalist step marker block (01/05) replacing soft doodle circle
 */
export const PrintStepBadge: React.FC<{
  label: string;
  brand: BrandTokens;
}> = ({ label, brand }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const snap = spring({
    frame: Math.max(0, frame - 2),
    fps,
    config: { damping: 16, stiffness: 240 },
  });

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        transform: `translateX(${interpolate(snap, [0, 1], [-18, 0])}px)`,
        opacity: snap,
      }}
    >
      <span
        style={{
          fontFamily: brand.typography.mono,
          fontSize: 22,
          fontWeight: 800,
          color: "#F7F5EF",
          background: brand.palette.ink,
          padding: "6px 14px",
          letterSpacing: "0.06em",
          border: `2px solid ${brand.palette.ink}`,
          boxShadow: `4px 4px 0px ${brand.palette.accent}`,
        }}
      >
        STEP {label}
      </span>
    </div>
  );
};

/**
 * Top-right PERPLEX Globe Seal (replaces cartoon robot orb)
 */
export const GlobeRoleSeal: React.FC<{
  stepIndex: number;
  brand: BrandTokens;
}> = ({ stepIndex, brand }) => {
  const spotColors = [
    brand.palette.accent,
    brand.palette.spotCyan ?? "#1D8FE1",
    brand.palette.ink,
    brand.palette.accent,
    brand.palette.spotCyan ?? "#1D8FE1",
  ];
  const spot = spotColors[(stepIndex - 1) % spotColors.length];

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
          padding: "12px 14px",
          border: `2.5px solid ${brand.palette.ink}`,
          background: brand.palette.surface,
          boxShadow: `5px 5px 0px ${spot}`,
        }}
      >
        <PerplexGlobeMark
          width={106}
          strokeColor={brand.palette.ink}
          fillBg={brand.palette.surface}
          pColor={spot}
        />
      </div>
      <span
        style={{
          fontFamily: brand.typography.mono,
          fontSize: 13,
          fontWeight: 800,
          letterSpacing: "0.12em",
          color: brand.palette.muted,
          textTransform: "uppercase",
        }}
      >
        ROLE // 0{stepIndex}
      </span>
    </div>
  );
};

/**
 * Ultra-tight heavy grotesque display headline (PERPLEX THE WORLD™ energy)
 */
export const HeadlineText: React.FC<{
  headline: string;
  accentWord?: string;
  brand: BrandTokens;
  color: string;
  fontSize: number;
  lineHeight?: number;
  uppercase?: boolean;
}> = ({
  headline,
  accentWord,
  brand,
  color,
  fontSize,
  lineHeight = 0.91,
  uppercase = true,
}) => {
  const baseStyle: React.CSSProperties = {
    fontFamily: brand.typography.display,
    fontSize,
    fontWeight: 900,
    lineHeight,
    letterSpacing: "-0.055em",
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
      <span style={{ color: brand.palette.accent }}>{accentWord}</span>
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
}> = ({ body, boldPhrase, brand, color, fontSize = 30 }) => {
  const baseStyle: React.CSSProperties = {
    fontFamily: brand.typography.sans,
    fontSize,
    lineHeight: 1.32,
    fontWeight: 500,
    color,
    margin: 0,
    letterSpacing: "-0.02em",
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
          fontWeight: 800,
          color: brand.palette.ink,
          background: "rgba(255, 59, 29, 0.14)",
          padding: "0 5px",
        }}
      >
        {boldPhrase}
      </strong>
      {after}
    </p>
  );
};

/**
 * Swiss hairline tabular progress footer (replaces rounded pill nav)
 */
export const ProgressNavBar: React.FC<{
  tabs: string[];
  activeIndex: number;
  brand: BrandTokens;
  swipeLabel?: string;
}> = ({ tabs, activeIndex, brand, swipeLabel = "SWIPE ->" }) => {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 36,
        left: 48,
        right: 48,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderTop: `2.5px solid ${brand.palette.ink}`,
        paddingTop: 18,
        zIndex: 25,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        {tabs.map((tab, i) => {
          const isActive = i === activeIndex;
          return (
            <div
              key={tab}
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 17,
                fontWeight: isActive ? 800 : 600,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                color: isActive ? "#F7F5EF" : brand.palette.muted,
                background: isActive ? brand.palette.ink : "transparent",
                padding: isActive ? "6px 12px" : "6px 2px",
              }}
            >
              0{i + 1} {tab}
            </div>
          );
        })}
      </div>

      <div
        style={{
          fontFamily: brand.typography.mono,
          fontSize: 17,
          fontWeight: 800,
          letterSpacing: "0.08em",
          color: "#F7F5EF",
          background: brand.palette.accent,
          border: `2px solid ${brand.palette.ink}`,
          boxShadow: `4px 4px 0px ${brand.palette.ink}`,
          padding: "7px 16px",
          textTransform: "uppercase",
        }}
      >
        {swipeLabel}
      </div>
    </div>
  );
};
