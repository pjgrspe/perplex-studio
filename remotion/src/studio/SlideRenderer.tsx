import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  BodyText,
  DiagonalRunwayTrim,
  FilmGrain,
  GalleryHeader,
  HeadlineText,
  HouseColophon,
  PerplexGlobeMark,
  ProgressNavBar,
  WovenZipTag,
} from "./EditorialChrome";
import { ProofWidget } from "./ProofWidgets";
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

export const SlideRenderer: React.FC<SingleSlideProps> = ({
  brand,
  navTabs,
  slide,
  isReel = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const heroSrc = resolveAsset(slide.assetUrl);
  const vPad = isReel ? 120 : 0;
  const totalSlides = 7;
  const indexTag = `0${slide.index} / 0${totalSlides}`;

  // 1. COVER HOOK SLIDE — High-Fashion B&W Gallery Lookbook + Off-White c/o Spec + Quoted Headline
  if (slide.template === "cover-hook") {
    const heroScale = interpolate(frame, [0, 150], [1.01, 1.05], {
      extrapolateRight: "clamp",
    });
    const headlineSnap = spring({
      frame: Math.max(0, frame - 4),
      fps,
      config: { damping: 20, stiffness: 150 },
    });

    return (
      <AbsoluteFill
        style={{
          backgroundColor: brand.palette.ink,
          overflow: "hidden",
        }}
      >
        {heroSrc ? (
          <Img
            src={heroSrc}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${heroScale})`,
            }}
          />
        ) : null}

        {/* Clean monochrome editorial vignette */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(10,10,10,0.78) 0%, rgba(10,10,10,0.14) 24%, rgba(10,10,10,0.18) 54%, rgba(10,10,10,0.92) 78%, rgba(10,10,10,0.99) 100%)",
          }}
        />

        <GalleryHeader brand={brand} dark slideIndexLabel={indexTag} />

        {/* Off-White™ style left-aligned c/o industrial spec block (top-left under header) */}
        <div
          style={{
            position: "absolute",
            top: 122 + vPad * 0.4,
            left: 56,
            right: 56,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            zIndex: 25,
          }}
        >
          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 14,
              lineHeight: 1.65,
              letterSpacing: "0.1em",
              color: "rgba(247, 247, 245, 0.82)",
              textTransform: "uppercase",
            }}
          >
            <div style={{ fontWeight: 700, color: "#FFFFFF" }}>
              PERPLEX STUDIOS™ c/o AGENT SYSTEMS
            </div>
            <div>{slide.eyebrow ?? "CLAUDE CODE · GEMINI · CODEX"}</div>
            <div style={{ color: "rgba(247,247,245,0.55)" }}>
              {brand.manifesto ?? "\"DISRUPT THE ORDINARY\""}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10 }}>
            <DiagonalRunwayTrim width={84} height={8} dark />
            {slide.pills && slide.pills.length > 0 && (
              <div style={{ display: "flex", gap: 8 }}>
                {slide.pills.map((pill) => (
                  <span
                    key={pill}
                    style={{
                      fontFamily: brand.typography.mono,
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      color: "rgba(247,247,245,0.85)",
                      border: "1px solid rgba(247,247,245,0.28)",
                      padding: "4px 9px",
                      background: "rgba(10,10,10,0.5)",
                    }}
                  >
                    {pill}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Lower third: Deadpan tight Helvetica display headline + surgical red quote marks */}
        <div
          style={{
            position: "absolute",
            left: 56,
            right: 56,
            bottom: 58 + vPad,
            zIndex: 25,
            transform: `translateY(${interpolate(headlineSnap, [0, 1], [20, 0])}px)`,
            opacity: headlineSnap,
          }}
        >
          <div style={{ marginBottom: 18 }}>
            <WovenZipTag text={'"LOOKBOOK // 001"'} brand={brand} accent delay={6} />
          </div>

          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#F7F7F5"
            fontSize={isReel ? 94 : 88}
            lineHeight={0.94}
            uppercase
            quoteAccent
            weight={700}
          />

          <div
            style={{
              marginTop: 28,
              paddingTop: 20,
              borderTop: "1px solid rgba(247,247,245,0.22)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 20,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 17,
                fontWeight: 500,
                letterSpacing: "0.02em",
                color: "rgba(247, 247, 245, 0.78)",
                maxWidth: 660,
                lineHeight: 1.4,
              }}
            >
              {slide.body ?? ""}
            </div>

            {!isReel && (
              <div
                style={{
                  fontFamily: brand.typography.mono,
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  color: brand.palette.ink,
                  background: "#F7F7F5",
                  padding: "11px 22px",
                  flexShrink: 0,
                  textTransform: "uppercase",
                }}
              >
                &ldquo;SWIPE&rdquo; &rarr;
              </div>
            )}
          </div>
        </div>

        <FilmGrain opacity={brand.rules.grainOpacity} />
      </AbsoluteFill>
    );
  }

  // 2. CTA CLOSER SLIDE — Runway Obsidian + Heavyweight Garment Canvas + Official P Globe + Surgical Zip-Tie
  if (slide.template === "cta-closer") {
    const enter = spring({
      frame: Math.max(0, frame - 4),
      fps,
      config: { damping: 18, stiffness: 160 },
    });

    return (
      <AbsoluteFill
        style={{
          backgroundColor: brand.palette.ink,
          overflow: "hidden",
        }}
      >
        {heroSrc ? (
          <Img
            src={heroSrc}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.48,
            }}
          />
        ) : null}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 48%, rgba(10,10,10,0.52) 0%, rgba(10,10,10,0.92) 82%)",
          }}
        />

        <GalleryHeader brand={brand} dark slideIndexLabel={indexTag} />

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
            zIndex: 20,
            opacity: enter,
            transform: `scale(${interpolate(enter, [0, 1], [0.96, 1])})`,
          }}
        >
          <div style={{ marginBottom: 30 }}>
            <PerplexGlobeMark width={206} variant="light" />
          </div>

          <div style={{ marginBottom: 24 }}>
            <WovenZipTag text={`"${slide.stamp ?? "FREE DROP"}"`} brand={brand} accent delay={6} />
          </div>

          <div
            style={{
              fontFamily: brand.typography.display,
              fontSize: 78,
              fontWeight: 600,
              lineHeight: 0.95,
              letterSpacing: "-0.03em",
              color: "rgba(247,247,245,0.68)",
              textTransform: "uppercase",
            }}
          >
            COMMENT
          </div>
          <div
            style={{
              fontFamily: brand.typography.display,
              fontSize: 132,
              fontWeight: 700,
              lineHeight: 0.94,
              letterSpacing: "-0.035em",
              color: "#FFFFFF",
              textTransform: "uppercase",
              marginTop: 6,
            }}
          >
            <span style={{ color: brand.palette.accent }}>&ldquo;</span>
            {slide.headline}
            <span style={{ color: brand.palette.accent }}>&rdquo;</span>
          </div>

          {slide.subline && (
            <div
              style={{
                marginTop: 34,
                fontFamily: brand.typography.mono,
                fontSize: 17,
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "rgba(247,247,245,0.88)",
                borderTop: "1px solid rgba(247,247,245,0.28)",
                borderBottom: "1px solid rgba(247,247,245,0.28)",
                padding: "14px 24px",
                maxWidth: 760,
                lineHeight: 1.5,
              }}
            >
              {slide.subline}
            </div>
          )}
        </div>

        <div
          style={{
            position: "absolute",
            left: 56,
            right: 56,
            bottom: 44 + vPad * 0.65,
            paddingTop: 18,
            borderTop: "1px solid rgba(247,247,245,0.18)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 25,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: "#FFFFFF",
            }}
          >
            {brand.funnel.followLeft}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 14,
              fontWeight: 500,
              letterSpacing: "0.08em",
              color: "rgba(247,247,245,0.68)",
            }}
          >
            {brand.funnel.defaultPsLine}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: "rgba(247,247,245,0.88)",
            }}
          >
            {brand.funnel.followRight}
          </span>
        </div>

        <FilmGrain opacity={brand.rules.grainOpacity} />
      </AbsoluteFill>
    );
  }

  // 3. STEP CARD — Gallery Off-White (#F7F7F5) + Luxury Whitespace + 1px Spec Sheet + Official Logo Colophon
  const stepNum = slide.activeNavIndex !== undefined ? slide.activeNavIndex + 1 : slide.index - 1;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: brand.palette.paper,
        overflow: "hidden",
      }}
    >
      <GalleryHeader brand={brand} dark={false} slideIndexLabel={indexTag} />

      <div
        style={{
          position: "absolute",
          top: 124 + vPad,
          left: 56,
          right: 56,
          bottom: 126 + vPad,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          zIndex: 15,
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 24,
            }}
          >
            <div style={{ flex: 1 }}>
              {slide.stepBadge && (
                <div style={{ marginBottom: 16 }}>
                  <WovenZipTag text={`STEP ${slide.stepBadge}`} brand={brand} />
                </div>
              )}

              <HeadlineText
                headline={`"${slide.headline}"`}
                brand={brand}
                color={brand.palette.ink}
                fontSize={72}
                lineHeight={0.95}
                uppercase
                quoteAccent={false}
                weight={700}
              />

              <div style={{ marginTop: 14 }}>
                <DiagonalRunwayTrim width={96} height={7} dark={false} />
              </div>
            </div>

            <HouseColophon stepIndex={Math.max(1, stepNum)} brand={brand} />
          </div>

          {slide.body && (
            <div style={{ marginTop: 22, maxWidth: 880 }}>
              <BodyText
                body={slide.body}
                boldPhrase={slide.boldPhrase}
                brand={brand}
                color="#363532"
                fontSize={25}
              />
            </div>
          )}
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            paddingTop: 22,
            paddingBottom: 10,
          }}
        >
          <ProofWidget slide={slide} brand={brand} />
        </div>
      </div>

      {!isReel && navTabs.length > 0 && slide.activeNavIndex !== undefined && (
        <ProgressNavBar
          tabs={navTabs}
          activeIndex={slide.activeNavIndex}
          brand={brand}
          swipeLabel={'"SWIPE" →'}
        />
      )}

      <FilmGrain opacity={brand.rules.grainOpacity * 0.85} />
    </AbsoluteFill>
  );
};
