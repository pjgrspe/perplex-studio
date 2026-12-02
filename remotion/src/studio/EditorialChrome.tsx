import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { BrandTokens } from "./types";

export const FilmGrain: React.FC<{ opacity: number }> = ({ opacity }) => {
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
        zIndex: 40,
      }}
    >
      <filter id="perplex-grain">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.78"
          numOctaves="3"
          stitchTiles="stitch"
        />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#perplex-grain)" />
    </svg>
  );
};

export const TopWordmark: React.FC<{
  brand: BrandTokens;
  dark: boolean;
}> = ({ brand, dark }) => {
  return (
    <div
      style={{
        position: "absolute",
        top: 44,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 25,
      }}
    >
      <div
        style={{
          fontFamily: brand.typography.sans,
          fontSize: 19,
          fontWeight: 700,
          letterSpacing: "0.26em",
          color: dark ? "rgba(245, 242, 236, 0.92)" : brand.palette.ink,
          textTransform: "uppercase",
        }}
      >
        {brand.wordmark}
      </div>
    </div>
  );
};

export const HandCircledStep: React.FC<{
  label: string;
  color: string;
  fontFamily: string;
}> = ({ label, color, fontFamily }) => {
  const frame = useCurrentFrame();
  const drawProgress = interpolate(frame, [4, 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dashLength = 290;

  return (
    <div
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 112,
        height: 62,
      }}
    >
      <svg
        width="112"
        height="62"
        viewBox="0 0 112 62"
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <path
          d="M 16 14 C 38 3, 86 5, 101 20 C 113 33, 99 54, 62 56 C 24 58, 5 44, 9 25 C 12 12, 34 9, 54 10"
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={dashLength}
          strokeDashoffset={dashLength * (1 - drawProgress)}
        />
      </svg>
      <span
        style={{
          fontFamily,
          fontSize: 30,
          fontWeight: 700,
          color,
          letterSpacing: "-0.02em",
          transform: "rotate(-4deg)",
        }}
      >
        {label}
      </span>
    </div>
  );
};

export const HandUnderline: React.FC<{
  width: number;
  color: string;
  delay?: number;
}> = ({ width, color, delay = 10 }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [delay, delay + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const len = width + 40;

  return (
    <svg
      width={width}
      height="16"
      viewBox={`0 0 ${width} 16`}
      style={{ display: "block", marginTop: 4, overflow: "visible" }}
    >
      <path
        d={`M 2 10 Q ${width * 0.35} 3, ${width * 0.68} 9 T ${width - 2} 7`}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={len}
        strokeDashoffset={len * (1 - progress)}
      />
    </svg>
  );
};

export const HandStamp: React.FC<{
  text: string;
  color: string;
  fontFamily: string;
  rotate?: number;
  delay?: number;
}> = ({ text, color, fontFamily, rotate = -7, delay = 18 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 14, stiffness: 220 },
  });

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "8px 18px",
        border: `3.5px solid ${color}`,
        borderRadius: 10,
        color,
        fontFamily,
        fontSize: 22,
        fontWeight: 800,
        letterSpacing: "0.09em",
        textTransform: "uppercase",
        transform: `rotate(${rotate}deg) scale(${interpolate(pop, [0, 1], [1.35, 1])})`,
        opacity: interpolate(pop, [0, 0.3, 1], [0, 1, 1]),
        background: "rgba(255, 77, 28, 0.06)",
      }}
    >
      {text}
    </div>
  );
};

export const RoleEmblem: React.FC<{
  stepIndex: number;
  brand: BrandTokens;
  avatarUrl?: string;
}> = ({ stepIndex, brand, avatarUrl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 16, stiffness: 160 },
  });

  const accentRings = [
    brand.palette.accent,
    "#E8E4DC",
    "#D97706",
    "#2563EB",
    "#059669",
  ];
  const ringColor = accentRings[(stepIndex - 1) % accentRings.length];

  return (
    <div
      style={{
        width: 132,
        height: 132,
        borderRadius: "50%",
        background: brand.palette.ink,
        border: `3px solid ${ringColor}`,
        boxShadow: "0 18px 40px rgba(17, 17, 19, 0.22)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        transform: `scale(${interpolate(enter, [0, 1], [0.82, 1])})`,
        opacity: enter,
        position: "relative",
        flexShrink: 0,
      }}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <svg width="86" height="86" viewBox="0 0 86 86">
          <defs>
            <radialGradient id={`orb-${stepIndex}`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#3B3B45" />
              <stop offset="65%" stopColor="#16161B" />
              <stop offset="100%" stopColor="#09090B" />
            </radialGradient>
          </defs>
          <rect
            x="11"
            y="15"
            width="64"
            height="56"
            rx="18"
            fill={`url(#orb-${stepIndex})`}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="2"
          />
          <circle cx="32" cy="43" r="6.5" fill={ringColor} />
          <circle cx="54" cy="43" r="6.5" fill={ringColor} />
          <rect
            x="33"
            y="6"
            width="20"
            height="6"
            rx="3"
            fill={ringColor}
            opacity="0.9"
          />
        </svg>
      )}
    </div>
  );
};

export const HeadlineText: React.FC<{
  headline: string;
  accentWord?: string;
  brand: BrandTokens;
  color: string;
  fontSize: number;
  lineHeight?: number;
  italicAccent?: boolean;
}> = ({
  headline,
  accentWord,
  brand,
  color,
  fontSize,
  lineHeight = 1.02,
  italicAccent = false,
}) => {
  const baseStyle: React.CSSProperties = {
    fontFamily: brand.typography.display,
    fontSize,
    fontWeight: 700,
    lineHeight,
    letterSpacing: "-0.03em",
    color,
    margin: 0,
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
      <span
        style={{
          color: brand.palette.accent,
          fontStyle: italicAccent ? "italic" : "normal",
        }}
      >
        {accentWord}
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
}> = ({ body, boldPhrase, brand, color, fontSize = 31 }) => {
  const baseStyle: React.CSSProperties = {
    fontFamily: brand.typography.sans,
    fontSize,
    lineHeight: 1.38,
    fontWeight: 400,
    color,
    margin: 0,
    letterSpacing: "-0.01em",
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
      <strong style={{ fontWeight: 700, color: brand.palette.ink }}>
        {boldPhrase}
      </strong>
      {after}
    </p>
  );
};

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
        bottom: 42,
        left: 56,
        right: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderTop: `1.5px solid ${brand.palette.border}`,
        paddingTop: 22,
        zIndex: 20,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
        {tabs.map((tab, i) => {
          const isActive = i === activeIndex;
          return (
            <div
              key={tab}
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 21,
                fontWeight: isActive ? 700 : 500,
                color: isActive ? brand.palette.ink : brand.palette.muted,
                borderBottom: isActive
                  ? `3px solid ${brand.palette.accent}`
                  : "3px solid transparent",
                paddingBottom: 6,
              }}
            >
              {tab}
            </div>
          );
        })}
      </div>

      <div
        style={{
          fontFamily: brand.typography.mono,
          fontSize: 17,
          fontWeight: 700,
          letterSpacing: "0.08em",
          color: brand.palette.ink,
          background: brand.palette.surface,
          border: `1.5px solid ${brand.palette.border}`,
          padding: "9px 18px",
          borderRadius: 999,
        }}
      >
        {swipeLabel}
      </div>
    </div>
  );
};
