import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "@perplex/frames";
import type { BrandTokens } from "./types";

/**
 * Fine 35mm silver-gelatin monochrome film grain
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
        zIndex: 55,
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
 * Brand logo mark (reads brand.logo.ink / brand.logo.light with clean typographic wordmark fallback for white-label users)
 */
export const PerplexGlobeMark: React.FC<{
  width?: number;
  variant?: "ink" | "light";
  brand?: BrandTokens;
}> = ({ width = 128, variant = "ink", brand }) => {
  // No bundled fallback image: a white-label install must never render someone else's logo.
  const logoPath = brand?.logo?.[variant];

  if (!logoPath) {
    const fg = variant === "light" ? "#F7F7F5" : (brand?.palette.ink ?? "#0A0A0A");
    return (
      <span
        style={{
          fontFamily: brand?.typography.display ?? "'Inter Tight', sans-serif",
          fontSize: Math.max(15, Math.round(width * 0.2)),
          fontWeight: 700,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: fg,
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        {brand?.wordmark ?? brand?.brandName ?? "STUDIO"}
      </span>
    );
  }

  const src =
    logoPath.startsWith("http://") ||
    logoPath.startsWith("https://") ||
    logoPath.startsWith("data:")
      ? logoPath
      : // staticFile() resolves inside public/ and rejects a "public/" prefix (absorbed repos write "public/logo.svg").
        staticFile(logoPath.replace(/^\/+/, "").replace(/^public\//, ""));

  return (
    <Img
      src={src}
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
 * Off-White monochrome 45-degree architectural diagonal runway stripe bar
 */
export const DiagonalRunwayTrim: React.FC<{
  width?: number | string;
  height?: number;
  dark?: boolean;
  opacity?: number;
}> = ({ width = 88, height = 10, dark = false, opacity = 1 }) => {
  const stripe = dark ? "rgba(247, 247, 245, 0.85)" : "#0A0A0A";
  return (
    <div
      style={{
        width,
        height,
        opacity,
        backgroundImage: `repeating-linear-gradient(-45deg, ${stripe} 0px, ${stripe} 6px, transparent 6px, transparent 13px)`,
        flexShrink: 0,
      }}
    />
  );
};

/**
 * Halftone dot-matrix graphic print field (Cosmos / Pinterest risograph DNA)
 */
export const HalftoneField: React.FC<{
  width: number;
  height: number;
  color: string;
  opacity?: number;
  style?: React.CSSProperties;
}> = ({ width, height, color, opacity = 0.14, style }) => {
  return (
    <div
      style={{
        width,
        height,
        opacity,
        backgroundImage: `radial-gradient(${color} 1.6px, transparent 1.6px)`,
        backgroundSize: "9px 9px",
        pointerEvents: "none",
        ...style,
      }}
    />
  );
};

/**
 * Industrial garment hang-tag SVG barcode (Off-White / archival streetwear spec)
 */
export const GarmentBarcode: React.FC<{
  color: string;
  code?: string;
  fontFamily: string;
  width?: number;
}> = ({ color, code = "PRX-001-2026", fontFamily, width = 126 }) => {
  const bars = [3, 1, 2, 1, 4, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 2, 1, 4, 1, 2, 1, 3, 2, 1, 2, 1, 3];
  let x = 0;

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <svg width={width} height="28" viewBox="0 0 112 28" style={{ display: "block" }}>
        {bars.map((w, i) => {
          const curX = x;
          x += w + 1.6;
          return <rect key={i} x={curX} y={0} width={w} height={28} fill={color} />;
        })}
      </svg>
      <span
        style={{
          fontFamily,
          fontSize: 10,
          fontWeight: 500,
          letterSpacing: "0.22em",
          color,
          opacity: 0.78,
        }}
      >
        {code}
      </span>
    </div>
  );
};

/**
 * Vertical rotated streetwear side-rail metadata (Stussy / Protect LDN / Goodwill Basement)
 */
export const VerticalSideRail: React.FC<{
  text: string;
  brand: BrandTokens;
  dark: boolean;
  side?: "left" | "right";
}> = ({ text, brand, dark, side = "left" }) => {
  const fg = dark ? "rgba(247,247,245,0.44)" : "rgba(10,10,10,0.44)";
  const rule = dark ? "rgba(247,247,245,0.14)" : "rgba(10,10,10,0.14)";

  return (
    <div
      style={{
        position: "absolute",
        top: 106,
        bottom: 106,
        [side]: 14,
        width: 24,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRight: side === "left" ? `1px solid ${rule}` : "none",
        borderLeft: side === "right" ? `1px solid ${rule}` : "none",
        zIndex: 22,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          writingMode: "vertical-rl",
          transform: side === "left" ? "rotate(180deg)" : "none",
          fontFamily: brand.typography.mono,
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: "0.24em",
          color: fg,
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    </div>
  );
};

/**
 * Circular archival streetwear seal stamp (HSO / Off-White / Japanese print DNA)
 */
export const CircularArchiveStamp: React.FC<{
  topText: string;
  bottomText: string;
  centerText: string;
  color: string;
  bg?: string;
  fontFamily: string;
  size?: number;
  rotate?: number;
}> = ({
  topText,
  bottomText,
  centerText,
  color,
  bg = "transparent",
  fontFamily,
  size = 114,
  rotate = -10,
}) => {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        border: `1.5px solid ${color}`,
        background: bg,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        transform: `rotate(${rotate}deg)`,
        padding: 8,
        position: "relative",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 5,
          borderRadius: "50%",
          border: `1px dashed ${color}`,
          opacity: 0.55,
        }}
      />
      <span
        style={{
          fontFamily,
          fontSize: 9.5,
          fontWeight: 600,
          letterSpacing: "0.14em",
          color,
          textTransform: "uppercase",
        }}
      >
        {topText}
      </span>
      <span
        style={{
          fontFamily,
          fontSize: 18,
          fontWeight: 700,
          letterSpacing: "0.06em",
          color,
          margin: "2px 0",
          textTransform: "uppercase",
        }}
      >
        {centerText}
      </span>
      <span
        style={{
          fontFamily,
          fontSize: 9.5,
          fontWeight: 600,
          letterSpacing: "0.14em",
          color,
          textTransform: "uppercase",
        }}
      >
        {bottomText}
      </span>
    </div>
  );
};

/**
 * Colossal cropped background poster typography (PRESSURE / BOHDI maximalist print scale)
 */
export const GhostPosterType: React.FC<{
  lines: string[];
  brand: BrandTokens;
  color: string;
  opacity?: number;
  fontSize?: number;
  top?: number;
  right?: number;
  left?: number;
}> = ({ lines, brand, color, opacity = 0.055, fontSize = 235, top = 210, left = -14, right }) => {
  return (
    <div
      style={{
        position: "absolute",
        top,
        left,
        right,
        pointerEvents: "none",
        userSelect: "none",
        zIndex: 4,
        overflow: "hidden",
      }}
    >
      {lines.map((line) => (
        <div
          key={line}
          style={{
            fontFamily: brand.typography.display,
            fontSize,
            fontWeight: 700,
            lineHeight: 0.82,
            letterSpacing: "-0.055em",
            color,
            opacity,
            textTransform: "uppercase",
            whiteSpace: "nowrap",
          }}
        >
          {line}
        </div>
      ))}
    </div>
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
      opacity: 0.5,
      userSelect: "none",
    }}
  >
    +
  </span>
);

/**
 * High-fashion streetwear architectural top header bar
 */
export const GalleryHeader: React.FC<{
  brand: BrandTokens;
  dark: boolean;
  slideIndexLabel?: string;
}> = ({ brand, dark, slideIndexLabel }) => {
  const fg = dark ? "#F7F7F5" : brand.palette.ink;
  const muted = dark ? "rgba(247, 247, 245, 0.58)" : brand.palette.muted;
  const rule = dark ? "rgba(247, 247, 245, 0.22)" : brand.palette.ink;

  return (
    <div
      style={{
        position: "absolute",
        top: 34,
        left: 54,
        right: 54,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: 15,
        borderBottom: `1.5px solid ${rule}`,
        zIndex: 30,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Crosshair color={fg} />
        <span
          style={{
            fontFamily: brand.typography.mono,
            fontSize: 13,
            fontWeight: 500,
            letterSpacing: "0.14em",
            color: muted,
            textTransform: "uppercase",
          }}
        >
          {brand.catalogCode ?? "CAT. 001 / ©2026"}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <PerplexGlobeMark width={58} variant={dark ? "light" : "ink"} brand={brand} />
        <span
          style={{
            fontFamily: brand.typography.display,
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: "0.18em",
            color: fg,
            textTransform: "uppercase",
          }}
        >
          {brand.wordmark}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span
          style={{
            fontFamily: brand.typography.mono,
            fontSize: 13,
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
 * Surgical woven-label / Off-White zip-tie micro-tag (<3% crimson hit)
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
      ? "rgba(247,247,245,0.28)"
      : brand.palette.ink;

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
        fontSize: 13,
        fontWeight: 600,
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
 * Top-right architectural garment hang-tag module (Official Logo + Barcode + Spec Code)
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
        alignItems: "stretch",
        border: `1.5px solid ${brand.palette.ink}`,
        background: brand.palette.surface,
        flexShrink: 0,
        width: 152,
      }}
    >
      <div
        style={{
          padding: "11px 14px",
          display: "flex",
          justifyContent: "center",
          borderBottom: `1px solid ${brand.palette.ink}`,
        }}
      >
        <PerplexGlobeMark width={104} variant="ink" brand={brand} />
      </div>
      <div
        style={{
          padding: "8px 10px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 5,
          background: brand.palette.paper,
        }}
      >
        <GarmentBarcode
          color={brand.palette.ink}
          code={`ROLE-0${stepIndex}-26`}
          fontFamily={brand.typography.mono}
          width={118}
        />
      </div>
    </div>
  );
};

/**
 * Crisp Inter Tight display headline with conceptual quotation framing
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
  editorialAccent?: boolean;
  weight?: number;
}> = ({
  headline,
  accentWord,
  brand,
  color,
  fontSize,
  lineHeight = 0.92,
  uppercase = true,
  quoteAccent = true,
  editorialAccent = true,
  weight = 800,
}) => {
  const baseStyle: React.CSSProperties = {
    fontFamily: brand.typography.display,
    fontSize,
    fontWeight: weight,
    lineHeight,
    letterSpacing: "-0.04em",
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
  const editorialFont = brand.typography.editorial ?? "'Instrument Serif', Georgia, serif";

  return (
    <h1 style={baseStyle}>
      {before}
      <span
        style={
          editorialAccent
            ? {
                fontFamily: editorialFont,
                fontStyle: "italic",
                fontWeight: 400,
                fontSize: Math.round(fontSize * 1.38),
                letterSpacing: "-0.015em",
                lineHeight: 0.82,
                color,
              }
            : { color }
        }
      >
        {quoteAccent ? (
          <>
            <span style={{ color: brand.palette.accent, fontStyle: "normal" }}>&ldquo;</span>
            {accentWord}
            <span style={{ color: brand.palette.accent, fontStyle: "normal" }}>&rdquo;</span>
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
  boldColor?: string;
  fontSize?: number;
}> = ({ body, boldPhrase, brand, color, boldColor, fontSize = 25 }) => {
  const strongCol = boldColor ?? brand.palette.ink;
  const baseStyle: React.CSSProperties = {
    fontFamily: brand.typography.sans,
    fontSize,
    lineHeight: 1.44,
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
          color: strongCol,
          borderBottom: `1.5px solid ${strongCol}`,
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
 * Architectural tabular footer nav (supports both Gallery White and Dark Full-Bleed Flash slides)
 */
export const ProgressNavBar: React.FC<{
  tabs: string[];
  activeIndex: number;
  brand: BrandTokens;
  dark?: boolean;
  swipeLabel?: string;
}> = ({ tabs, activeIndex, brand, dark = false, swipeLabel = '"SWIPE" →' }) => {
  const ruleCol = dark ? "rgba(247,247,245,0.22)" : brand.palette.ink;
  const mutedCol = dark ? "rgba(247,247,245,0.52)" : brand.palette.muted;
  const activeBg = dark ? "#F7F7F5" : brand.palette.ink;
  const activeFg = dark ? brand.palette.ink : "#FFFFFF";

  return (
    <div
      style={{
        position: "absolute",
        bottom: 34,
        left: 54,
        right: 54,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderTop: `1px solid ${ruleCol}`,
        paddingTop: 16,
        zIndex: 28,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        {tabs.map((tab, i) => {
          const isActive = i === activeIndex;
          return (
            <div
              key={tab}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontFamily: brand.typography.mono,
                fontSize: 13,
                fontWeight: isActive ? 600 : 400,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: isActive ? activeFg : mutedCol,
                background: isActive ? activeBg : "transparent",
                padding: isActive ? "6px 11px" : "6px 2px",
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
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: "0.14em",
          color: activeFg,
          background: activeBg,
          padding: "8px 16px",
          textTransform: "uppercase",
        }}
      >
        {swipeLabel}
      </div>
    </div>
  );
};
