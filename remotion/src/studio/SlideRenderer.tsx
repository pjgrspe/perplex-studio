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
  FilmGrain,
  GlobeRoleSeal,
  HeadlineText,
  PerplexGlobeMark,
  PosterHeader,
  PrintStepBadge,
  ProgressNavBar,
  RisographStamp,
  TickerStrip,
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
  const indexTag = `[0${slide.index}/0${totalSlides}]`;
  const ticker =
    brand.tickerText ??
    "PERPLEX STUDIOS™ /// DISRUPT THE ORDINARY /// CLAUDE CODE /// GEMINI /// CODEX";

  // 1. COVER HOOK SLIDE — Raw 35mm Street-Print Poster + Tight Grotesque + Wireframe P Globe + Ticker
  if (slide.template === "cover-hook") {
    const heroScale = interpolate(frame, [0, 150], [1.01, 1.06], {
      extrapolateRight: "clamp",
    });
    const headlineSnap = spring({
      frame: Math.max(0, frame - 4),
      fps,
      config: { damping: 18, stiffness: 180 },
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
              filter: "contrast(1.12)",
            }}
          />
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: brand.palette.ink,
            }}
          />
        )}

        {/* Stark print-poster contrast wash */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(17,17,17,0.82) 0%, rgba(17,17,17,0.22) 26%, rgba(17,17,17,0.28) 50%, rgba(17,17,17,0.94) 79%, rgba(17,17,17,0.99) 100%)",
          }}
        />

        <PosterHeader brand={brand} dark slideIndexLabel={indexTag} />

        {/* Brutalist framed role tags */}
        {slide.pills && slide.pills.length > 0 && (
          <div
            style={{
              position: "absolute",
              top: 124 + vPad * 0.4,
              left: 48,
              right: 48,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              zIndex: 25,
            }}
          >
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {slide.pills.map((pill, idx) => {
                const p = spring({
                  frame: Math.max(0, frame - (8 + idx * 5)),
                  fps,
                  config: { damping: 16, stiffness: 220 },
                });
                return (
                  <div
                    key={pill}
                    style={{
                      fontFamily: brand.typography.mono,
                      fontSize: 16,
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "#F7F5EF",
                      background: "rgba(17, 17, 17, 0.85)",
                      border: "2px solid #F7F5EF",
                      padding: "7px 14px",
                      opacity: p,
                      transform: `translateY(${interpolate(p, [0, 1], [10, 0])}px)`,
                    }}
                  >
                    [{pill}]
                  </div>
                );
              })}
            </div>

            <RisographStamp
              text={brand.manifesto ?? "DISRUPT THE ORDINARY."}
              color={brand.palette.spotCyan ?? "#1D8FE1"}
              fontFamily={brand.typography.mono}
              rotate={2}
              delay={12}
              filled
            />
          </div>
        )}

        {/* Bottom-left colossal tight grotesque headline + hard SWIPE block */}
        <div
          style={{
            position: "absolute",
            left: 48,
            right: 48,
            bottom: 84 + vPad,
            zIndex: 25,
            transform: `translateY(${interpolate(headlineSnap, [0, 1], [24, 0])}px)`,
            opacity: headlineSnap,
          }}
        >
          {slide.eyebrow && (
            <div
              style={{
                display: "inline-block",
                fontFamily: brand.typography.mono,
                fontSize: 17,
                fontWeight: 800,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: brand.palette.ink,
                background: brand.palette.accent,
                padding: "5px 12px",
                marginBottom: 18,
              }}
            >
              {slide.eyebrow}
            </div>
          )}

          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#F7F5EF"
            fontSize={isReel ? 98 : 90}
            lineHeight={0.9}
            uppercase
          />

          <div
            style={{
              marginTop: 28,
              paddingTop: 20,
              borderTop: "2px solid rgba(247,245,239,0.28)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 20,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 20,
                fontWeight: 600,
                color: "rgba(247, 245, 239, 0.85)",
                maxWidth: 650,
                lineHeight: 1.35,
              }}
            >
              {slide.body ?? ""}
            </div>

            {!isReel && (
              <div
                style={{
                  fontFamily: brand.typography.mono,
                  fontSize: 19,
                  fontWeight: 900,
                  letterSpacing: "0.08em",
                  color: brand.palette.ink,
                  background: "#F7F5EF",
                  border: `2px solid ${brand.palette.ink}`,
                  boxShadow: `5px 5px 0px ${brand.palette.accent}`,
                  padding: "11px 20px",
                  flexShrink: 0,
                  textTransform: "uppercase",
                }}
              >
                {slide.swipeLabel ?? "SWIPE ->"}
              </div>
            )}
          </div>
        </div>

        <TickerStrip
          text={ticker}
          brand={brand}
          bottom={0}
          bg={brand.palette.accent}
          color={brand.palette.ink}
        />

        <FilmGrain opacity={brand.rules.grainOpacity} />
      </AbsoluteFill>
    );
  }

  // 2. CTA CLOSER SLIDE — Streetwear Drop Closer with Stretched P Globe + Colossal Comment Trigger
  if (slide.template === "cta-closer") {
    const enter = spring({
      frame: Math.max(0, frame - 4),
      fps,
      config: { damping: 16, stiffness: 180 },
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
              opacity: 0.65,
              filter: "contrast(1.15)",
            }}
          />
        ) : null}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 48%, rgba(17,17,17,0.58) 0%, rgba(17,17,17,0.92) 82%)",
          }}
        />

        <TickerStrip
          text={ticker}
          brand={brand}
          top={0}
          bg={brand.palette.accent}
          color={brand.palette.ink}
        />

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
            transform: `scale(${interpolate(enter, [0, 1], [0.95, 1])})`,
          }}
        >
          <div style={{ marginBottom: 26 }}>
            <PerplexGlobeMark
              width={186}
              strokeColor="#F7F5EF"
              fillBg={brand.palette.ink}
              pColor={brand.palette.accent}
            />
          </div>

          <div style={{ marginBottom: 22 }}>
            <RisographStamp
              text={slide.stamp ?? "FREE DROP"}
              color={brand.palette.accent}
              fontFamily={brand.typography.mono}
              rotate={-3}
              delay={6}
              filled
            />
          </div>

          <div
            style={{
              fontFamily: brand.typography.display,
              fontSize: 94,
              fontWeight: 900,
              lineHeight: 0.9,
              letterSpacing: "-0.055em",
              color: "#F7F5EF",
              textTransform: "uppercase",
            }}
          >
            COMMENT
          </div>
          <div
            style={{
              fontFamily: brand.typography.display,
              fontSize: 132,
              fontWeight: 900,
              lineHeight: 0.9,
              letterSpacing: "-0.06em",
              color: brand.palette.accent,
              textTransform: "uppercase",
              marginTop: 6,
            }}
          >
            &ldquo;{slide.headline}&rdquo;
          </div>

          {slide.subline && (
            <div
              style={{
                marginTop: 32,
                fontFamily: brand.typography.mono,
                fontSize: 21,
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#F7F5EF",
                border: "2px solid rgba(247,245,239,0.45)",
                background: "rgba(17,17,17,0.8)",
                padding: "14px 24px",
                maxWidth: 780,
                lineHeight: 1.4,
              }}
            >
              {slide.subline}
            </div>
          )}
        </div>

        {/* Footer corner callouts + P.S. line */}
        <div
          style={{
            position: "absolute",
            left: 48,
            right: 48,
            bottom: 44 + vPad * 0.65,
            paddingTop: 18,
            borderTop: "2px solid rgba(247,245,239,0.28)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 25,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.display,
              fontSize: 18,
              fontWeight: 900,
              letterSpacing: "-0.03em",
              color: "#F7F5EF",
            }}
          >
            {brand.funnel.followLeft}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 17,
              fontWeight: 700,
              color: brand.palette.accent,
            }}
          >
            {brand.funnel.defaultPsLine}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 16,
              fontWeight: 800,
              letterSpacing: "0.1em",
              color: "rgba(247, 245, 239, 0.85)",
            }}
          >
            {brand.funnel.followRight}
          </span>
        </div>

        <FilmGrain opacity={brand.rules.grainOpacity} />
      </AbsoluteFill>
    );
  }

  // 3. STEP CARD — Xerox Chalk Stock + Swiss Hairline Frame + Tight Grotesque + Wireframe P Seal + Hard Print Card
  const stepNum = slide.activeNavIndex !== undefined ? slide.activeNavIndex + 1 : slide.index - 1;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: brand.palette.paper,
        overflow: "hidden",
      }}
    >
      <PosterHeader brand={brand} dark={false} slideIndexLabel={indexTag} />

      <div
        style={{
          position: "absolute",
          top: 118 + vPad,
          left: 48,
          right: 48,
          bottom: 124 + vPad,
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
                  <PrintStepBadge label={slide.stepBadge} brand={brand} />
                </div>
              )}

              <HeadlineText
                headline={slide.headline}
                accentWord={slide.accentWord}
                brand={brand}
                color={brand.palette.ink}
                fontSize={72}
                lineHeight={0.92}
                uppercase
              />

              {/* Crisp print accent rule */}
              <div
                style={{
                  marginTop: 12,
                  width: 140,
                  height: 7,
                  background: brand.palette.accent,
                }}
              />
            </div>

            <GlobeRoleSeal stepIndex={Math.max(1, stepNum)} brand={brand} />
          </div>

          {slide.body && (
            <div style={{ marginTop: 22, maxWidth: 920 }}>
              <BodyText
                body={slide.body}
                boldPhrase={slide.boldPhrase}
                brand={brand}
                color="#2C2A27"
                fontSize={30}
              />
            </div>
          )}
        </div>

        {/* Vertically balanced Swiss Print Proof Widget */}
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
          swipeLabel={slide.swipeLabel}
        />
      )}

      <FilmGrain opacity={brand.rules.grainOpacity * 0.9} />
    </AbsoluteFill>
  );
};
