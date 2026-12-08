import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "@perplex/frames";
import { FilmGrain } from "./EditorialChrome";
import type { SingleSlideProps } from "./types";

function resolveAsset(assetUrl?: string): string | undefined {
  if (!assetUrl) return undefined;
  if (
    assetUrl.startsWith("http://") ||
    assetUrl.startsWith("https://") ||
    assetUrl.startsWith("data:")
  ) {
    return assetUrl;
  }
  return staticFile(assetUrl.replace(/^\/+/, ""));
}

/**
 * Multi-Style Showcase Templates inspired by Japanese Risograph & Swiss Brutalist print posters:
 *  - `riso-poster`: Warm uncoated paper + cobalt risograph artwork + bold vermilion overprint display typography
 *  - `brutalist-poster`: Giant edge-to-edge stacked monumental typography + high-contrast editorial color block + hardware/product centerpiece
 *  - `launch-video-16x9`: Widescreen 1920x1080 kinetic product launch trailer frame
 */
export const ShowcaseStyleSlide: React.FC<SingleSlideProps> = ({
  brand,
  slide,
  isReel = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const heroSrc = resolveAsset(slide.assetUrl);
  const photoFilter = brand.visualAnchor?.photoFilter ?? "none";
  const vPad = isReel ? 120 : 0;

  const enter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 18, stiffness: 170 },
  });
  const zoom = interpolate(frame, [0, 150], [1.0, 1.045], { extrapolateRight: "clamp" });

  // 1. RISO-POSTER — Japanese Risograph Print Poster (Cobalt artwork + bold overprint headline)
  if (slide.template === "riso-poster") {
    const risoAccent = brand.palette.accent || "#D92B2B";
    const risoBlue = brand.palette.spotCyan || "#1E5AA8";

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.paper, overflow: "hidden" }}>
        {/* Risograph artwork blended cleanly into textured paper above the footer strip */}
        {heroSrc && (
          <Img
            src={heroSrc}
            style={{
              position: "absolute",
              top: 52,
              left: 0,
              width: "100%",
              height: "80%",
              objectFit: "contain",
              filter: photoFilter,
              mixBlendMode: "multiply",
              opacity: 0.94,
              transform: `scale(${zoom})`,
            }}
          />
        )}

        {/* Subtle risograph halftone dot texture along upper edge */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `radial-gradient(${risoBlue} 1.2px, transparent 1.2px)`,
            backgroundSize: "11px 11px",
            opacity: 0.08,
            pointerEvents: "none",
            zIndex: 8,
          }}
        />

        {/* Top Print Colophon */}
        <div
          style={{
            position: "absolute",
            top: 44,
            left: 52,
            right: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 24,
            fontFamily: brand.typography.mono,
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            color: risoBlue,
          }}
        >
          <span>{brand.wordmark}</span>
          <span>{slide.eyebrow ?? "LIMITED POP-UP // 2026"}</span>
        </div>

        {/* Center Overprint Bold Risograph Typography (Inspired by Japanese print posters) */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 60px",
            textAlign: "center",
            zIndex: 22,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [16, 0])}px)`,
          }}
        >
          <h1
            style={{
              margin: 0,
              fontFamily: brand.typography.display,
              fontSize: 126,
              fontWeight: 700,
              lineHeight: 0.88,
              letterSpacing: "-0.045em",
              textTransform: "uppercase",
              color: risoAccent,
              mixBlendMode: "multiply",
              maxWidth: 880,
            }}
          >
            {slide.headline}
          </h1>
        </div>

        {/* Bottom Print Strip */}
        <div
          style={{
            position: "absolute",
            left: 52,
            right: 52,
            bottom: 48 + vPad * 0.5,
            paddingTop: 18,
            borderTop: `2px solid ${risoBlue}`,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 24,
            zIndex: 26,
          }}
        >
          <div>
            {slide.subline && (
              <div
                style={{
                  fontFamily: brand.typography.display,
                  fontSize: 30,
                  fontWeight: 700,
                  color: risoBlue,
                  letterSpacing: "-0.02em",
                }}
              >
                {slide.subline}
              </div>
            )}
            {slide.body && (
              <div
                style={{
                  marginTop: 4,
                  fontFamily: brand.typography.sans,
                  fontSize: 20,
                  fontWeight: 500,
                  color: brand.palette.ink,
                }}
              >
                {slide.body}
              </div>
            )}
          </div>

          {slide.priceBadge && (
            <div
              style={{
                background: risoAccent,
                color: "#FFFBF5",
                fontFamily: brand.typography.mono,
                fontSize: 18,
                fontWeight: 600,
                letterSpacing: "0.1em",
                padding: "12px 20px",
                flexShrink: 0,
              }}
            >
              {slide.priceBadge}
            </div>
          )}
        </div>

        <FilmGrain opacity={0.055} />
      </AbsoluteFill>
    );
  }

  // 2. BRUTALIST-POSTER — Monumental Stacked Poster Typography + Editorial Color Block + Hardware Subject
  if (slide.template === "brutalist-poster") {
    const stackLines = slide.stackLines ?? ["SYN", "TH", "01"];
    const spotBlue = brand.palette.spotCyan || "#2563EB";

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
        {/* Giant Monumental Cropped Background Poster Type (PRESSURE-inspired print scale) */}
        <div
          style={{
            position: "absolute",
            top: 40,
            left: -18,
            right: -18,
            bottom: 40,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            pointerEvents: "none",
            userSelect: "none",
            zIndex: 6,
          }}
        >
          {stackLines.map((line) => (
            <div
              key={line}
              style={{
                fontFamily: brand.typography.display,
                fontSize: 365,
                fontWeight: 700,
                lineHeight: 0.78,
                letterSpacing: "-0.065em",
                textTransform: "uppercase",
                color: "rgba(242,241,236,0.14)",
                whiteSpace: "nowrap",
              }}
            >
              {line}
            </div>
          ))}
        </div>

        {/* Top Minimal Brutalist Header */}
        <div
          style={{
            position: "absolute",
            top: 42,
            left: 52,
            right: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 28,
            fontFamily: brand.typography.mono,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "rgba(242,241,236,0.8)",
          }}
        >
          <span>{brand.wordmark}</span>
          <span>{slide.eyebrow ?? "HARDWARE LAUNCH"}</span>
        </div>

        {/* Centered Crisp Product Plate */}
        {heroSrc && (
          <div
            style={{
              position: "absolute",
              top: 168 + vPad * 0.4,
              left: 96,
              right: 96,
              height: 640,
              overflow: "hidden",
              border: "1.5px solid rgba(242,241,236,0.28)",
              boxShadow: "0 30px 60px rgba(0,0,0,0.65)",
              zIndex: 18,
              opacity: enter,
              transform: `scale(${interpolate(enter, [0, 1], [0.96, 1])})`,
            }}
          >
            <Img
              src={heroSrc}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                filter: photoFilter,
                transform: `scale(${zoom})`,
              }}
            />
          </div>
        )}

        {/* High-Contrast Swiss Editorial Accent Block (Overlapping lower-right corner of the plate) */}
        <div
          style={{
            position: "absolute",
            right: 52,
            bottom: 248 + vPad * 0.5,
            width: 390,
            background: brand.palette.accent,
            padding: "24px 28px",
            zIndex: 26,
            boxShadow: "0 18px 40px rgba(0,0,0,0.48)",
          }}
        >
          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.8)",
              marginBottom: 8,
            }}
          >
            {slide.roleLabel ?? "EDITION 01"}
          </div>
          <div
            style={{
              fontFamily: brand.typography.editorial ?? "'Instrument Serif', Georgia, serif",
              fontSize: 40,
              lineHeight: 1.02,
              color: "#FFFFFF",
            }}
          >
            {slide.subline ?? "Precision built for tactile sound."}
          </div>
        </div>

        {/* Bottom Giant Headline + Spec Strip */}
        <div
          style={{
            position: "absolute",
            left: 52,
            right: 52,
            bottom: 52 + vPad * 0.5,
            zIndex: 28,
          }}
        >
          <h1
            style={{
              margin: 0,
              fontFamily: brand.typography.display,
              fontSize: 84,
              fontWeight: 700,
              lineHeight: 0.94,
              letterSpacing: "-0.04em",
              color: "#FFFFFF",
              maxWidth: 620,
            }}
          >
            {slide.headline}
          </h1>

          <div
            style={{
              marginTop: 20,
              paddingTop: 16,
              borderTop: "1px solid rgba(242,241,236,0.22)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontFamily: brand.typography.mono,
              fontSize: 14,
              letterSpacing: "0.14em",
              color: "rgba(242,241,236,0.72)",
            }}
          >
            <span>{slide.body}</span>
            <span style={{ color: spotBlue, fontWeight: 600 }}>
              {slide.priceBadge ?? "PRE-ORDER OPEN →"}
            </span>
          </div>
        </div>

        <FilmGrain opacity={0.05} />
      </AbsoluteFill>
    );
  }

  // 3. SWISS-ZINE-POSTER — Pure Bold Typographic Print Poster (Inspired by "no rest for the creative" / Swiss zines)
  if (slide.template === "swiss-zine-poster") {
    const spotBlue = brand.palette.spotCyan || "#1E88E5";
    const lines = slide.stackLines ?? ["no rest", "for the", "creative."];

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.paper, overflow: "hidden" }}>
        {/* Top Swiss Poster Colophon */}
        <div
          style={{
            position: "absolute",
            top: 44,
            left: 54,
            right: 54,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: brand.typography.mono,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "rgba(18,18,18,0.62)",
            zIndex: 24,
          }}
        >
          <span>{brand.wordmark}</span>
          <span>{slide.eyebrow ?? "ISSUE 04 // TOKYO"}</span>
        </div>

        {/* Bold Cobalt Graphic Star Behind Center Typography */}
        <svg
          width="540"
          height="540"
          viewBox="0 0 200 200"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -52%) rotate(-8deg)",
            opacity: 0.9,
            zIndex: 8,
            pointerEvents: "none",
          }}
        >
          <polygon
            points="100,8 124,72 192,76 138,118 158,186 100,146 42,186 62,118 8,76 76,72"
            fill={spotBlue}
          />
        </svg>

        {/* Giant Tight-Tracked Swiss Poster Typography */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 56px",
            textAlign: "center",
            zIndex: 20,
            opacity: enter,
          }}
        >
          {lines.map((line, i) => (
            <div
              key={line}
              style={{
                fontFamily: brand.typography.display,
                fontSize: 176,
                fontWeight: 700,
                lineHeight: 0.86,
                letterSpacing: "-0.06em",
                color: brand.palette.ink,
                marginTop: i === 1 ? 14 : 0,
              }}
            >
              {line}
            </div>
          ))}
        </div>

        {/* Bottom Editorial Exhibition Strip */}
        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            bottom: 48 + vPad * 0.5,
            paddingTop: 18,
            borderTop: `2px solid ${brand.palette.ink}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 24,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: brand.typography.display,
                fontSize: 28,
                fontWeight: 700,
                color: brand.palette.ink,
                letterSpacing: "-0.02em",
              }}
            >
              {slide.subline ?? "Design & Sound Exhibition"}
            </div>
            <div
              style={{
                marginTop: 4,
                fontFamily: brand.typography.sans,
                fontSize: 19,
                color: brand.palette.muted,
              }}
            >
              {slide.body ?? "Poster series rendered directly from JSON tokens."}
            </div>
          </div>
          {slide.priceBadge && (
            <span
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.14em",
                color: "#FFFFFF",
                background: brand.palette.ink,
                padding: "12px 20px",
              }}
            >
              {slide.priceBadge}
            </span>
          )}
        </div>

        <FilmGrain opacity={0.055} />
      </AbsoluteFill>
    );
  }

  // 4. LAUNCH-VIDEO-16X9 — Widescreen 1920x1080 Product Launch Trailer Frame
  const progress = interpolate(frame, [0, 150], [0.18, 0.72], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          gridTemplateColumns: "1.05fr 0.95fr",
          gap: 0,
        }}
      >
        {/* Left Widescreen Editorial Launch Story */}
        <div
          style={{
            padding: "76px 84px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            borderRight: "1px solid rgba(255,255,255,0.14)",
            zIndex: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontFamily: brand.typography.mono,
              fontSize: 15,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.7)",
            }}
          >
            <span>{brand.wordmark}</span>
            <span style={{ color: brand.palette.accent }}>16:9 LAUNCH TRAILER</span>
          </div>

          <div style={{ opacity: enter }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                fontFamily: brand.typography.mono,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.78)",
                marginBottom: 24,
              }}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  background: brand.palette.accent,
                  display: "inline-block",
                }}
              />
              {slide.eyebrow ?? "SCENE 02 // PRODUCT REVEAL"}
            </div>

            <h1
              style={{
                margin: 0,
                fontFamily: brand.typography.display,
                fontSize: 112,
                fontWeight: 700,
                lineHeight: 0.92,
                letterSpacing: "-0.045em",
                color: "#FFFFFF",
              }}
            >
              {slide.headline}
            </h1>

            {slide.body && (
              <p
                style={{
                  margin: "28px 0 0",
                  fontFamily: brand.typography.sans,
                  fontSize: 28,
                  lineHeight: 1.4,
                  color: "rgba(255,255,255,0.78)",
                  maxWidth: 680,
                }}
              >
                {slide.body}
              </p>
            )}
          </div>

          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: brand.typography.mono,
                fontSize: 14,
                letterSpacing: "0.16em",
                color: "rgba(255,255,255,0.58)",
                marginBottom: 12,
              }}
            >
              <span>00:14 / 00:30 · 30FPS PERPLEX RENDER</span>
              <span style={{ color: "#FFFFFF" }}>{slide.priceBadge ?? "NOW SHIPPING"}</span>
            </div>
            <div
              style={{
                width: "100%",
                height: 3,
                background: "rgba(255,255,255,0.16)",
              }}
            >
              <div
                style={{
                  width: `${progress * 100}%`,
                  height: "100%",
                  background: brand.palette.accent,
                }}
              />
            </div>
          </div>
        </div>

        {/* Right Widescreen Product Cinema Frame */}
        <div style={{ position: "relative", overflow: "hidden", background: "#161618" }}>
          {heroSrc && (
            <Img
              src={heroSrc}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                filter: photoFilter,
                transform: `scale(${zoom})`,
              }}
            />
          )}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(90deg, rgba(14,15,18,0.45) 0%, rgba(14,15,18,0) 24%, rgba(14,15,18,0) 100%)",
            }}
          />
        </div>
      </div>

      <FilmGrain opacity={0.04} />
    </AbsoluteFill>
  );
};
