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
import {
  BodyText,
  FilmGrain,
  GalleryHeader,
  GhostPosterType,
  HeadlineText,
  HouseColophon,
  PerplexGlobeMark,
  ProgressNavBar,
  WovenZipTag,
} from "./EditorialChrome";
import { FoodPromoSlide } from "./FoodPromoTemplates";
import { ProofWidget } from "./ProofWidgets";
import { ShowcaseStyleSlide } from "./ShowcaseStyleTemplates";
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
 * Ultra-minimal high-fashion monograph header (brand logo + subtle index)
 */
const MonographHeader: React.FC<{
  brand: SingleSlideProps["brand"];
  dark: boolean;
  index: number;
  total?: number;
  mediumLabel?: string;
}> = ({ brand, dark, index, total = 7, mediumLabel }) => {
  const fg = dark ? "rgba(247,247,245,0.68)" : "rgba(10,10,10,0.52)";
  return (
    <div
      style={{
        position: "absolute",
        top: 40,
        left: 54,
        right: 54,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        zIndex: 35,
      }}
    >
      <PerplexGlobeMark width={76} variant={dark ? "light" : "ink"} brand={brand} />

      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {mediumLabel && (
          <span
            style={{
              fontFamily: "'IBM Plex Mono', monospace",
              fontSize: 12,
              fontWeight: 500,
              letterSpacing: "0.16em",
              color: fg,
              textTransform: "uppercase",
            }}
          >
            {mediumLabel}
          </span>
        )}
        <span
          style={{
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.14em",
            color: dark ? "#F7F7F5" : "#0A0A0A",
          }}
        >
          {String(index).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
};

/**
 * Clean editorial role eyebrow (e.g. ■ 01 / THE STRATEGIST)
 */
const RoleEyebrow: React.FC<{
  number?: string;
  label?: string;
  dark: boolean;
  accent: string;
}> = ({ number, label, dark, accent }) => {
  if (!number && !label) return null;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        marginBottom: 16,
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          background: accent,
          display: "inline-block",
          flexShrink: 0,
        }}
      />
      <span
        style={{
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: 14,
          fontWeight: 600,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color: dark ? "rgba(247,247,245,0.82)" : "#0A0A0A",
        }}
      >
        {number ? `${number} / ${label ?? ""}` : label}
      </span>
    </div>
  );
};

export const SlideRenderer: React.FC<SingleSlideProps> = ({
  brand,
  navTabs,
  slide,
  isReel = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const totalSlides = slide.totalSlides ?? 7;
  const slideTotalLabel = String(totalSlides).padStart(2, "0");
  const slideNumLabel = String(slide.index).padStart(2, "0");
  const heroSrc = resolveAsset(slide.assetUrl);
  const photoFilter = brand.visualAnchor?.photoFilter ?? "none";
  const ghostLines =
    brand.ghostLines && brand.ghostLines.length > 0
      ? brand.ghostLines
      : brand.brandName.toUpperCase().split(/\s+/).slice(0, 2);
  const vPad = isReel ? 130 : 0;
  const heroScale = interpolate(frame, [0, 150], [1.01, 1.055], {
    extrapolateRight: "clamp",
  });
  const enter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 20, stiffness: 165 },
  });
  const subEnter = spring({
    frame: Math.max(0, frame - 12),
    fps,
    config: { damping: 20, stiffness: 160 },
  });

  // =========================================================================
  // BESPOKE COMMERCE / FOOD PROMO TEMPLATES (Zero streetwear quotes or jargon)
  // =========================================================================
  if (
    slide.template === "promo-hero" ||
    slide.template === "promo-menu" ||
    slide.template === "promo-order"
  ) {
    return <FoodPromoSlide brand={brand} navTabs={navTabs} slide={slide} isReel={isReel} />;
  }

  if (
    slide.template === "riso-poster" ||
    slide.template === "brutalist-poster" ||
    slide.template === "swiss-zine-poster" ||
    slide.template === "launch-video-16x9"
  ) {
    return <ShowcaseStyleSlide brand={brand} navTabs={navTabs} slide={slide} isReel={isReel} />;
  }

  // =========================================================================
  // ART-HOUSE MIXED-MEDIUMS MAGAZINE TEMPLATES (Zero SVG gimmicks, pure art)
  // =========================================================================

  // 1. ARTHOUSE-COVER — Direct-Flash Monochrome Fashion Portrait + Editorial Title
  if (slide.template === "arthouse-cover") {
    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
        {heroSrc && (
          <Img
            src={heroSrc}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: photoFilter,
              transform: `scale(${heroScale})`,
            }}
          />
        )}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(10,10,10,0.58) 0%, rgba(10,10,10,0.04) 24%, rgba(10,10,10,0.08) 52%, rgba(10,10,10,0.88) 78%, rgba(10,10,10,0.98) 100%)",
          }}
        />

        <MonographHeader brand={brand} dark index={slide.index} total={totalSlides} />

        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            bottom: 58 + vPad,
            zIndex: 26,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [18, 0])}px)`,
          }}
        >
          {slide.eyebrow && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 18,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  background: brand.palette.accent,
                  display: "inline-block",
                }}
              />
              <span
                style={{
                  fontFamily: brand.typography.mono,
                  fontSize: 13,
                  fontWeight: 600,
                  letterSpacing: "0.18em",
                  color: "rgba(247,247,245,0.78)",
                  textTransform: "uppercase",
                }}
              >
                {slide.eyebrow}
              </span>
            </div>
          )}

          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#FFFFFF"
            fontSize={isReel ? 90 : 84}
            lineHeight={0.95}
            uppercase={false}
            quoteAccent
            editorialAccent
            weight={700}
          />

          <div
            style={{
              marginTop: 28,
              paddingTop: 22,
              borderTop: "1px solid rgba(247,247,245,0.22)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              opacity: subEnter,
            }}
          >
            <span
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 25,
                fontWeight: 400,
                color: "rgba(247,247,245,0.84)",
                letterSpacing: "-0.01em",
              }}
            >
              {slide.body}
            </span>

            {!isReel && (
              <span
                style={{
                  fontFamily: brand.typography.mono,
                  fontSize: 13,
                  fontWeight: 600,
                  letterSpacing: "0.16em",
                  color: brand.palette.ink,
                  background: "#FFFFFF",
                  padding: "10px 18px",
                  flexShrink: 0,
                }}
              >
                SWIPE &rarr;
              </span>
            )}
          </div>
        </div>

        <FilmGrain opacity={0.05} />
      </AbsoluteFill>
    );
  }

  // 2. ARTHOUSE-GALLERY-PLATE — Museum Exhibition Page (Gallery Bone + 35mm Contact Sheet Plate)
  if (slide.template === "arthouse-gallery-plate") {
    const imgZoom = interpolate(frame, [0, 150], [1.08, 1.13], {
      extrapolateRight: "clamp",
    });

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.paper, overflow: "hidden" }}>
        <MonographHeader
          brand={brand}
          dark={slide.headerDark ?? false}
          index={slide.index}
          total={totalSlides}
          mediumLabel={slide.mediumLabel}
        />

        {/* Subtle oversized sculptural serif numeral watermark */}
        <div
          style={{
            position: "absolute",
            top: 90 + vPad * 0.4,
            right: 36,
            fontFamily: brand.typography.editorial ?? "'Instrument Serif', Georgia, serif",
            fontStyle: "italic",
            fontSize: 260,
            lineHeight: 0.8,
            color: brand.palette.ink,
            opacity: 0.055,
            pointerEvents: "none",
            userSelect: "none",
            zIndex: 4,
          }}
        >
          {slide.roleNumber ?? "01"}
        </div>

        {/* Top Editorial Title Block — Role Title as Massive Hero */}
        <div
          style={{
            position: "absolute",
            top: 112 + vPad * 0.55,
            left: 54,
            right: 54,
            zIndex: 20,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px)`,
          }}
        >
          <RoleEyebrow
            label={slide.roleLabel}
            dark={false}
            accent={brand.palette.accent}
          />
          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color={brand.palette.ink}
            fontSize={88}
            lineHeight={0.94}
            uppercase={false}
            quoteAccent
            editorialAccent
            weight={700}
          />
          {slide.subline && (
            <div
              style={{
                marginTop: 14,
                fontFamily: brand.typography.display,
                fontSize: 33,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "#292926",
                lineHeight: 1.15,
              }}
            >
              {slide.subline}
            </div>
          )}
        </div>

        {/* Center Exhibition Plate — Impasto Oil Painting on Linen */}
        {heroSrc && (
          <div
            style={{
              position: "absolute",
              top: 344 + vPad * 0.65,
              left: 54,
              right: 54,
              bottom: 148 + vPad * 0.65,
              border: `1.5px solid ${brand.palette.ink}`,
              overflow: "hidden",
              background: "#111",
              boxShadow: "0 22px 44px rgba(10,10,10,0.12)",
              zIndex: 16,
            }}
          >
            <Img
              src={heroSrc}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "50% 50%",
                filter: photoFilter,
                transform: `scale(${imgZoom})`,
              }}
            />
          </div>
        )}

        {/* Bottom Clean Single-Line Editorial Caption */}
        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            bottom: 54 + vPad * 0.5,
            paddingTop: 18,
            borderTop: "1px solid rgba(10,10,10,0.18)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
            zIndex: 24,
            opacity: subEnter,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.sans,
              fontSize: 24,
              fontWeight: 400,
              color: "#222220",
              lineHeight: 1.35,
            }}
          >
            {slide.body}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.16em",
              color: brand.palette.muted,
              flexShrink: 0,
            }}
          >
            PLATE {slide.roleNumber ?? "01"}
          </span>
        </div>

        <FilmGrain opacity={0.04} />
      </AbsoluteFill>
    );
  }

  // 3. ARTHOUSE-SPLIT-EDITORIAL — 58% Full-Bleed Fashion Textile Swatches + 42% Deep Obsidian Magazine Block
  if (slide.template === "arthouse-split-editorial") {
    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
        {/* Top 58% Full-Bleed Direct-Flash Garment Swatch Photography */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: isReel ? "56%" : "58%",
            overflow: "hidden",
            borderBottom: "1px solid rgba(247,247,245,0.2)",
          }}
        >
          {heroSrc && (
            <Img
              src={heroSrc}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "50% 48%",
                filter: photoFilter,
                transform: `scale(${heroScale})`,
              }}
            />
          )}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(180deg, rgba(247,247,245,0.28) 0%, rgba(10,10,10,0) 20%, rgba(10,10,10,0) 84%, rgba(10,10,10,0.32) 100%)",
            }}
          />
        </div>

        <MonographHeader
          brand={brand}
          dark={slide.headerDark ?? false}
          index={slide.index}
          total={totalSlides}
          mediumLabel={slide.mediumLabel}
        />

        {/* Bottom 42% Crisp Obsidian Editorial Panel */}
        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            top: isReel ? "59%" : "61%",
            bottom: 54 + vPad * 0.5,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            zIndex: 24,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px)`,
          }}
        >
          <div>
            <RoleEyebrow
              label={slide.roleLabel}
              dark
              accent={brand.palette.accent}
            />
            <HeadlineText
              headline={slide.headline}
              accentWord={slide.accentWord}
              brand={brand}
              color="#FFFFFF"
              fontSize={86}
              lineHeight={0.94}
              uppercase={false}
              quoteAccent
              editorialAccent
              weight={700}
            />
            {slide.subline && (
              <div
                style={{
                  marginTop: 16,
                  fontFamily: brand.typography.display,
                  fontSize: 33,
                  fontWeight: 600,
                  letterSpacing: "-0.02em",
                  color: "rgba(247,247,245,0.88)",
                  lineHeight: 1.15,
                }}
              >
                {slide.subline}
              </div>
            )}
          </div>

          <div
            style={{
              paddingTop: 20,
              borderTop: "1px solid rgba(247,247,245,0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 24,
              opacity: subEnter,
            }}
          >
            <span
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 24,
                fontWeight: 400,
                color: "rgba(247,247,245,0.8)",
                lineHeight: 1.35,
              }}
            >
              {slide.body}
            </span>

            {/* Minimal 3-chip brand palette swatch */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <span
                style={{
                  width: 16,
                  height: 16,
                  background: brand.palette.ink,
                  border: "1px solid rgba(247,247,245,0.45)",
                }}
              />
              <span style={{ width: 16, height: 16, background: brand.palette.paper }} />
              <span style={{ width: 16, height: 16, background: brand.palette.accent }} />
            </div>
          </div>
        </div>

        <FilmGrain opacity={0.05} />
      </AbsoluteFill>
    );
  }

  // 4A. ARTHOUSE-MANUSCRIPT — Museum-Grade Archival Editorial Redline Proof Sheet (Copywriter)
  if (slide.template === "arthouse-manuscript") {
    const redline1 = interpolate(frame, [10, 24], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const redline2 = interpolate(frame, [20, 34], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const redline3 = interpolate(frame, [30, 44], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const rewriteEnter = spring({
      frame: Math.max(0, frame - 36),
      fps,
      config: { damping: 20, stiffness: 165 },
    });

    const RedlinedWord: React.FC<{ children: React.ReactNode; progress: number }> = ({
      children,
      progress,
    }) => (
      <span style={{ position: "relative", display: "inline-block", color: "rgba(10,10,10,0.42)" }}>
        {children}
        <span
          style={{
            position: "absolute",
            left: -4,
            right: -4,
            top: "54%",
            height: 3.5,
            background: brand.palette.accent,
            transformOrigin: "left center",
            transform: `scaleX(${progress})`,
          }}
        />
      </span>
    );

    const draftLines = [
      {
        num: "01",
        tag: "CUT",
        progress: redline1,
        content: (
          <>
            <RedlinedWord progress={redline1}>Delve</RedlinedWord> into the{" "}
            <RedlinedWord progress={redline1}>tapestry</RedlinedWord> of AI.
          </>
        ),
      },
      {
        num: "02",
        tag: "CUT",
        progress: redline2,
        content: (
          <>
            <RedlinedWord progress={redline2}>Seamlessly</RedlinedWord>{" "}
            <RedlinedWord progress={redline2}>unlock</RedlinedWord> your brand.
          </>
        ),
      },
      {
        num: "03",
        tag: "BAN",
        progress: redline3,
        content: (
          <>
            <RedlinedWord progress={redline3}>Elevate</RedlinedWord> every post{" "}
            <RedlinedWord progress={redline3}>&mdash;</RedlinedWord> effortlessly.
          </>
        ),
      },
    ];

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
        <MonographHeader brand={brand} dark index={slide.index} total={totalSlides} mediumLabel={slide.mediumLabel} />

        {/* Subtle oversized sculptural serif numeral watermark */}
        <div
          style={{
            position: "absolute",
            top: 90 + vPad * 0.4,
            right: 36,
            fontFamily: brand.typography.editorial ?? "'Instrument Serif', Georgia, serif",
            fontStyle: "italic",
            fontSize: 260,
            lineHeight: 0.8,
            color: "#FFFFFF",
            opacity: 0.055,
            pointerEvents: "none",
            userSelect: "none",
            zIndex: 4,
          }}
        >
          {slide.roleNumber ?? "03"}
        </div>

        {/* Top Editorial Hero Role Title */}
        <div
          style={{
            position: "absolute",
            top: 112 + vPad * 0.55,
            left: 54,
            right: 54,
            zIndex: 20,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px)`,
          }}
        >
          <RoleEyebrow
            label={slide.roleLabel}
            dark
            accent={brand.palette.accent}
          />
          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#FFFFFF"
            fontSize={88}
            lineHeight={0.94}
            uppercase={false}
            quoteAccent
            editorialAccent
            weight={700}
          />
          {slide.subline && (
            <div
              style={{
                marginTop: 14,
                fontFamily: brand.typography.display,
                fontSize: 33,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "rgba(247,247,245,0.88)",
                lineHeight: 1.15,
              }}
            >
              {slide.subline}
            </div>
          )}
        </div>

        {/* Center Archival Cotton Proof Sheet Artwork */}
        <div
          style={{
            position: "absolute",
            top: 356 + vPad * 0.65,
            left: 54,
            right: 54,
            bottom: 148 + vPad * 0.65,
            background: "#F4F2EC",
            border: "1px solid rgba(247,247,245,0.22)",
            boxShadow: "0 28px 64px rgba(0,0,0,0.65)",
            padding: "34px 44px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            zIndex: 18,
          }}
        >
          {/* Manuscript sheet header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 18,
              borderBottom: "1px solid rgba(10,10,10,0.16)",
              fontFamily: brand.typography.mono,
              fontSize: 12,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
            }}
          >
            <span style={{ color: "rgba(10,10,10,0.52)" }}>GALLEY PROOF // DRAFT 01</span>
            <span style={{ color: brand.palette.accent, fontWeight: 600 }}>REDLINED BY AGENT 03</span>
          </div>

          {/* Redlined ChatGPT slop specimen */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18, padding: "18px 0" }}>
            {draftLines.map((line) => (
              <div
                key={line.num}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: 20,
                }}
              >
                <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
                  <span
                    style={{
                      fontFamily: brand.typography.mono,
                      fontSize: 13,
                      color: "rgba(10,10,10,0.34)",
                    }}
                  >
                    {line.num}
                  </span>
                  <span
                    style={{
                      fontFamily: brand.typography.editorial ?? "'Instrument Serif', Georgia, serif",
                      fontSize: 52,
                      lineHeight: 1.06,
                      color: "rgba(10,10,10,0.78)",
                      letterSpacing: "-0.01em",
                    }}
                  >
                    {line.content}
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.14em",
                    color: brand.palette.accent,
                    border: `1px solid ${brand.palette.accent}`,
                    padding: "3px 8px",
                    opacity: line.progress,
                    flexShrink: 0,
                  }}
                >
                  {line.tag}
                </span>
              </div>
            ))}
          </div>

          {/* Editorial Rewrite Rule */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              margin: "6px 0",
            }}
          >
            <div style={{ flex: 1, height: 1, background: "rgba(10,10,10,0.18)" }} />
            <span
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.2em",
                color: brand.palette.ink,
              }}
            >
              HUMAN REVISION &darr;
            </span>
            <div style={{ flex: 1, height: 1, background: "rgba(10,10,10,0.18)" }} />
          </div>

          {/* Final Clean Human Rewrite */}
          <div
            style={{
              paddingTop: 14,
              opacity: rewriteEnter,
              transform: `translateY(${interpolate(rewriteEnter, [0, 1], [10, 0])}px)`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.display,
                fontSize: 44,
                fontWeight: 700,
                lineHeight: 1.06,
                letterSpacing: "-0.03em",
                color: brand.palette.ink,
              }}
            >
              I built a 5-person AI marketing team.
              <br />
              Zero employees. Runs my whole brand.
            </div>
            <div
              style={{
                marginTop: 22,
                paddingTop: 14,
                borderTop: "1px solid rgba(10,10,10,0.14)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: brand.typography.mono,
                fontSize: 12,
                letterSpacing: "0.16em",
              }}
            >
              <span style={{ color: "rgba(10,10,10,0.52)" }}>0 EM-DASHES // 0 CLICHES</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, color: brand.palette.ink, fontWeight: 600 }}>
                <span style={{ width: 7, height: 7, background: brand.palette.accent, display: "inline-block" }} />
                APPROVED FOR PRINT
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Clean Caption Bar */}
        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            bottom: 54 + vPad * 0.5,
            paddingTop: 18,
            borderTop: "1px solid rgba(247,247,245,0.22)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
            zIndex: 24,
            opacity: subEnter,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.sans,
              fontSize: 24,
              fontWeight: 400,
              color: "rgba(247,247,245,0.88)",
              lineHeight: 1.35,
            }}
          >
            {slide.body}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.16em",
              color: "rgba(247,247,245,0.58)",
              flexShrink: 0,
            }}
          >
            PLATE {slide.roleNumber ?? "03"}
          </span>
        </div>

        <FilmGrain opacity={0.05} />
      </AbsoluteFill>
    );
  }

  // 4. ARTHOUSE-CINEMA-BLEED — Full-Bleed 35mm Monochrome Photograph (Top Hero Role Title + Unobstructed Subject Center + Bottom Line)
  if (slide.template === "arthouse-cinema-bleed") {
    const bleedZoom = interpolate(frame, [0, 150], [1.01, 1.06], {
      extrapolateRight: "clamp",
    });

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
        {heroSrc && (
          <Img
            src={heroSrc}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "50% 68%",
              filter: photoFilter,
              transform: `scale(${bleedZoom})`,
            }}
          />
        )}

        {/* Top & bottom cinema framing vignettes leaving the typewriter & silver-ringed hands 100% crisp */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(10,10,10,0.95) 0%, rgba(10,10,10,0.82) 25%, rgba(10,10,10,0.12) 42%, rgba(10,10,10,0.06) 74%, rgba(10,10,10,0.94) 93%, rgba(10,10,10,0.99) 100%)",
          }}
        />

        <MonographHeader brand={brand} dark index={slide.index} total={totalSlides} mediumLabel={slide.mediumLabel} />

        {/* Top-Anchored Hero Role Title */}
        <div
          style={{
            position: "absolute",
            top: 112 + vPad * 0.6,
            left: 54,
            right: 54,
            zIndex: 24,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px)`,
          }}
        >
          <RoleEyebrow
            label={slide.roleLabel}
            dark
            accent={brand.palette.accent}
          />
          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#FFFFFF"
            fontSize={88}
            lineHeight={0.94}
            uppercase={false}
            quoteAccent
            editorialAccent
            weight={700}
          />
          {slide.subline && (
            <div
              style={{
                marginTop: 14,
                fontFamily: brand.typography.display,
                fontSize: 33,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "rgba(247,247,245,0.9)",
                lineHeight: 1.15,
              }}
            >
              {slide.subline}
            </div>
          )}
        </div>

        {/* Bottom Clean Caption Bar */}
        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            bottom: 54 + vPad * 0.6,
            paddingTop: 18,
            borderTop: "1px solid rgba(247,247,245,0.22)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
            zIndex: 24,
            opacity: subEnter,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.sans,
              fontSize: 24,
              fontWeight: 400,
              color: "rgba(247,247,245,0.88)",
              lineHeight: 1.35,
            }}
          >
            {slide.body}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.16em",
              color: "rgba(247,247,245,0.58)",
              flexShrink: 0,
            }}
          >
            PLATE {slide.roleNumber ?? "03"}
          </span>
        </div>

        <FilmGrain opacity={0.05} />
      </AbsoluteFill>
    );
  }

  // 5. ARTHOUSE-INK-POSTER — Gallery Bone Fashion Spread (Asymmetric Framed 35mm Hasselblad Photo + Bottom Magazine Typography)
  if (slide.template === "arthouse-ink-poster") {
    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.paper, overflow: "hidden" }}>
        <MonographHeader
          brand={brand}
          dark={slide.headerDark ?? false}
          index={slide.index}
          total={totalSlides}
          mediumLabel={slide.mediumLabel}
        />

        {/* Large Upper Gallery Fashion Print Plate */}
        {heroSrc && (
          <div
            style={{
              position: "absolute",
              top: 112 + vPad * 0.5,
              left: 54,
              right: 54,
              height: isReel ? 960 : 700,
              border: `1.5px solid ${brand.palette.ink}`,
              overflow: "hidden",
              background: "#0A0A0A",
              boxShadow: "0 22px 44px rgba(10,10,10,0.12)",
              zIndex: 16,
            }}
          >
            <Img
              src={heroSrc}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "50% 45%",
                filter: photoFilter,
                transform: `scale(${heroScale})`,
              }}
            />
          </div>
        )}

        {/* Bottom Architectural Typography Block on Bone Paper — Role Title as Massive Hero */}
        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            bottom: 54 + vPad * 0.55,
            zIndex: 24,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px)`,
          }}
        >
          <RoleEyebrow
            label={slide.roleLabel}
            dark={false}
            accent={brand.palette.accent}
          />
          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color={brand.palette.ink}
            fontSize={88}
            lineHeight={0.94}
            uppercase={false}
            quoteAccent
            editorialAccent
            weight={700}
          />
          {slide.subline && (
            <div
              style={{
                marginTop: 14,
                fontFamily: brand.typography.display,
                fontSize: 33,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "#292926",
                lineHeight: 1.15,
              }}
            >
              {slide.subline}
            </div>
          )}
          <div
            style={{
              marginTop: 22,
              paddingTop: 18,
              borderTop: "1px solid rgba(10,10,10,0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 24,
              opacity: subEnter,
            }}
          >
            <span
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 24,
                fontWeight: 400,
                color: "#222220",
                lineHeight: 1.35,
              }}
            >
              {slide.body}
            </span>
            <span
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: "0.16em",
                color: brand.palette.muted,
                flexShrink: 0,
              }}
            >
              PLATE {slide.roleNumber ?? "04"}
            </span>
          </div>
        </div>

        <FilmGrain opacity={0.04} />
      </AbsoluteFill>
    );
  }

  // 6. ARTHOUSE-MONOLITH — Brutalist Chrome 3D Sculpture + Razor-Thin Code Render Hairline
  if (slide.template === "arthouse-monolith") {
    const progress = interpolate(frame, [10, 110], [0.12, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const curFrame = Math.max(1, Math.round(progress * 150));

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
        {heroSrc && (
          <Img
            src={heroSrc}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: photoFilter,
              transform: `scale(${heroScale})`,
            }}
          />
        )}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(10,10,10,0.62) 0%, rgba(10,10,10,0.08) 26%, rgba(10,10,10,0.16) 52%, rgba(10,10,10,0.92) 78%, rgba(10,10,10,0.99) 100%)",
          }}
        />

        <MonographHeader brand={brand} dark index={slide.index} total={totalSlides} mediumLabel={slide.mediumLabel} />

        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            bottom: 54 + vPad * 0.6,
            zIndex: 26,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [16, 0])}px)`,
          }}
        >
          <RoleEyebrow
            label={slide.roleLabel}
            dark
            accent={brand.palette.accent}
          />
          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#FFFFFF"
            fontSize={88}
            lineHeight={0.94}
            uppercase={false}
            quoteAccent
            editorialAccent
            weight={700}
          />

          {slide.subline && (
            <div
              style={{
                marginTop: 14,
                fontFamily: brand.typography.display,
                fontSize: 33,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "rgba(247,247,245,0.92)",
                lineHeight: 1.15,
              }}
            >
              {slide.subline}
            </div>
          )}

          <p
            style={{
              margin: "14px 0 0 0",
              fontFamily: brand.typography.sans,
              fontSize: 22,
              fontWeight: 400,
              color: "rgba(247,247,245,0.74)",
              lineHeight: 1.38,
              maxWidth: 960,
            }}
          >
            {slide.body}
          </p>

          {/* Ultra-sleek 2px architectural render hairline — zero bulky terminal box */}
          <div style={{ marginTop: 26, opacity: subEnter }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontFamily: brand.typography.mono,
                fontSize: 12,
                letterSpacing: "0.14em",
                color: "rgba(247,247,245,0.62)",
                marginBottom: 10,
              }}
            >
              <span>RENDERING CAROUSEL + 9:16 REEL</span>
              <span style={{ color: "#FFFFFF", fontWeight: 600 }}>
                FRAME {curFrame} / 150
              </span>
            </div>
            <div
              style={{
                width: "100%",
                height: 2,
                background: "rgba(247,247,245,0.18)",
                overflow: "hidden",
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

        <FilmGrain opacity={0.05} />
      </AbsoluteFill>
    );
  }

  // 7. ARTHOUSE-CTA — Iconic High-Fashion Monogram Closer (Zero fake drips, razor-sharp crimson rule)
  if (slide.template === "arthouse-cta" || slide.template === "cta-closer") {
    const ruleGrow = spring({
      frame: Math.max(0, frame - 10),
      fps,
      config: { damping: 22, stiffness: 150 },
    });

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
        {heroSrc && (
          <Img
            src={heroSrc}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.5,
              filter: photoFilter,
              transform: `scale(${heroScale})`,
            }}
          />
        )}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 48%, rgba(10,10,10,0.42) 0%, rgba(10,10,10,0.92) 82%)",
          }}
        />

        <GhostPosterType
          lines={ghostLines}
          brand={brand}
          color="#FFFFFF"
          opacity={0.045}
          fontSize={360}
          top={180 + vPad * 0.4}
          left={-18}
        />

        <div
          style={{
            position: "absolute",
            top: 40,
            right: 54,
            fontFamily: brand.typography.mono,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.14em",
            color: "rgba(247,247,245,0.68)",
            zIndex: 35,
          }}
        >
          {slideNumLabel} / {slideTotalLabel}
        </div>

        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 64px",
            textAlign: "center",
            zIndex: 24,
            opacity: enter,
            transform: `scale(${interpolate(enter, [0, 1], [0.96, 1])})`,
          }}
        >
          <div style={{ marginBottom: 34 }}>
            <PerplexGlobeMark width={210} variant="light" brand={brand} />
          </div>

          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 15,
              fontWeight: 500,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "rgba(247,247,245,0.68)",
              marginBottom: 14,
            }}
          >
            {slide.ctaLead ?? "Want my AI team?"}
          </div>

          <div
            style={{
              fontFamily: brand.typography.display,
              fontSize: 54,
              fontWeight: 600,
              lineHeight: 1,
              letterSpacing: "-0.025em",
              color: "rgba(247,247,245,0.82)",
            }}
          >
            {slide.ctaAction ?? "Comment"}
          </div>

          <div
            style={{
              marginTop: 6,
              fontFamily: brand.typography.editorial ?? "'Instrument Serif', Georgia, serif",
              fontStyle: "italic",
              fontSize: 190,
              fontWeight: 400,
              lineHeight: 0.86,
              letterSpacing: "-0.02em",
              color: "#FFFFFF",
            }}
          >
            <span style={{ color: brand.palette.accent, fontStyle: "normal" }}>&ldquo;</span>
            {slide.headline}
            <span style={{ color: brand.palette.accent, fontStyle: "normal" }}>&rdquo;</span>
          </div>

          {/* Razor-sharp architectural crimson accent rule */}
          <div
            style={{
              marginTop: 28,
              width: Math.round(320 * ruleGrow),
              height: 3,
              background: brand.palette.accent,
            }}
          />

          <div
            style={{
              marginTop: 28,
              fontFamily: brand.typography.sans,
              fontSize: 28,
              fontWeight: 400,
              color: "rgba(247,247,245,0.9)",
              letterSpacing: "-0.01em",
              opacity: subEnter,
            }}
          >
            {slide.body ?? "I'll DM you the free setup."}
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 54,
            right: 54,
            bottom: 44 + vPad * 0.65,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 26,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.16em",
              color: "rgba(247,247,245,0.78)",
            }}
          >
            {brand.funnel.followLeft}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 12,
              color: "rgba(247,247,245,0.58)",
            }}
          >
            {brand.funnel.defaultPsLine}
          </span>
        </div>

        <FilmGrain opacity={0.05} />
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // LEGACY / SPEC TEMPLATES (Preserved for technical deep-dive campaigns)
  // =========================================================================
  const indexTag = `${slideNumLabel} / ${slideTotalLabel}`;
  const stepNum = slide.activeNavIndex !== undefined ? slide.activeNavIndex + 1 : slide.index - 1;

  if (slide.template === "cover-hook") {
    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
        {heroSrc && (
          <Img
            src={heroSrc}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
          />
        )}
        <GalleryHeader brand={brand} dark slideIndexLabel={indexTag} />
        <div style={{ position: "absolute", left: 56, right: 56, bottom: 56 + vPad, zIndex: 25 }}>
          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#FFFFFF"
            fontSize={84}
            uppercase
            quoteAccent
            editorialAccent
            weight={700}
          />
        </div>
        <FilmGrain opacity={brand.rules.grainOpacity} />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: brand.palette.paper, overflow: "hidden" }}>
      <GalleryHeader brand={brand} dark={false} slideIndexLabel={indexTag} />
      <div
        style={{
          position: "absolute",
          top: 118 + vPad,
          left: 56,
          right: 56,
          bottom: 120 + vPad,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          zIndex: 15,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 24 }}>
          <div style={{ flex: 1 }}>
            {slide.stepBadge && (
              <div style={{ marginBottom: 12 }}>
                <WovenZipTag text={`STEP ${slide.stepBadge}`} brand={brand} />
              </div>
            )}
            <HeadlineText
              headline={slide.headline}
              brand={brand}
              color={brand.palette.ink}
              fontSize={68}
              uppercase
              quoteAccent={false}
              editorialAccent={false}
              weight={700}
            />
            {slide.body && (
              <div style={{ marginTop: 16, maxWidth: 820 }}>
                <BodyText
                  body={slide.body}
                  boldPhrase={slide.boldPhrase}
                  brand={brand}
                  color="#292825"
                  fontSize={24}
                />
              </div>
            )}
          </div>
          <HouseColophon stepIndex={Math.max(1, stepNum)} brand={brand} />
        </div>
        <ProofWidget slide={slide} brand={brand} glass={false} />
      </div>
      {!isReel && navTabs.length > 0 && slide.activeNavIndex !== undefined && (
        <ProgressNavBar tabs={navTabs} activeIndex={slide.activeNavIndex} brand={brand} />
      )}
      <FilmGrain opacity={brand.rules.grainOpacity} />
    </AbsoluteFill>
  );
};
