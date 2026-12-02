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
  HandCircledStep,
  HandStamp,
  HandUnderline,
  HeadlineText,
  ProgressNavBar,
  RoleEmblem,
  TopWordmark,
} from "./EditorialChrome";
import { ProofWidget } from "./ProofWidgets";
import type { SingleSlideProps } from "./types";

function resolveAsset(assetUrl?: string): string | undefined {
  if (!assetUrl) return undefined;
  if (assetUrl.startsWith("http://") || assetUrl.startsWith("https://") || assetUrl.startsWith("data:")) {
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
  const avatarSrc = resolveAsset(slide.avatarUrl);
  const vPad = isReel ? 120 : 0;

  // 1. COVER HOOK SLIDE (Dark Noir + Full-bleed Studio Hero + Floating Pills + Giant Display Hook)
  if (slide.template === "cover-hook") {
    const heroScale = interpolate(frame, [0, 150], [1.02, 1.07], {
      extrapolateRight: "clamp",
    });
    const headlineRise = spring({
      frame: Math.max(0, frame - 6),
      fps,
      config: { damping: 18, stiffness: 130 },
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
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `radial-gradient(circle at 52% 38%, rgba(255, 77, 28, 0.28) 0%, rgba(17, 17, 19, 0.96) 62%, ${brand.palette.ink} 100%)`,
            }}
          />
        )}

        {/* Editorial vignette for guaranteed crisp headline contrast */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(17,17,19,0.68) 0%, rgba(17,17,19,0.12) 28%, rgba(17,17,19,0.22) 56%, rgba(17,17,19,0.94) 86%, rgba(17,17,19,0.99) 100%)",
          }}
        />

        <TopWordmark brand={brand} dark />

        {/* Floating modular role pills */}
        {slide.pills && slide.pills.length > 0 && (
          <div
            style={{
              position: "absolute",
              top: 150 + vPad * 0.5,
              left: 56,
              right: 56,
              display: "flex",
              justifyContent: "center",
              gap: 14,
              flexWrap: "wrap",
              zIndex: 20,
            }}
          >
            {slide.pills.map((pill, idx) => {
              const p = spring({
                frame: Math.max(0, frame - (10 + idx * 6)),
                fps,
                config: { damping: 15, stiffness: 180 },
              });
              return (
                <div
                  key={pill}
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 19,
                    fontWeight: 600,
                    color: "#F5F2EC",
                    background: "rgba(17, 17, 19, 0.68)",
                    border: "1.5px solid rgba(245, 242, 236, 0.24)",
                    backdropFilter: "blur(8px)",
                    padding: "10px 22px",
                    borderRadius: 999,
                    opacity: p,
                    transform: `translateY(${interpolate(p, [0, 1], [16, 0])}px)`,
                  }}
                >
                  {pill}
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom-left giant display hook + bottom-right SWIPE pill */}
        <div
          style={{
            position: "absolute",
            left: 60,
            right: 60,
            bottom: 68 + vPad,
            zIndex: 20,
            transform: `translateY(${interpolate(headlineRise, [0, 1], [32, 0])}px)`,
            opacity: headlineRise,
          }}
        >
          {slide.eyebrow && (
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: brand.palette.accent,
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
            color="#F5F2EC"
            fontSize={isReel ? 98 : 92}
            lineHeight={0.98}
            italicAccent
          />

          <div
            style={{
              marginTop: 34,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 24,
                color: "rgba(245, 242, 236, 0.78)",
                maxWidth: 640,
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
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: "#FFFFFF",
                  background: brand.palette.accent,
                  padding: "13px 24px",
                  borderRadius: 999,
                  flexShrink: 0,
                }}
              >
                {slide.swipeLabel ?? "SWIPE ->"}
              </div>
            )}
          </div>
        </div>

        <FilmGrain opacity={brand.rules.grainOpacity} />
      </AbsoluteFill>
    );
  }

  // 2. CTA CLOSER SLIDE (High-contrast Comment Trigger)
  if (slide.template === "cta-closer") {
    const enter = spring({
      frame: Math.max(0, frame - 4),
      fps,
      config: { damping: 16, stiffness: 150 },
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
              opacity: 0.72,
            }}
          />
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `radial-gradient(circle at 50% 48%, rgba(255, 77, 28, 0.24) 0%, rgba(17, 17, 19, 0.96) 58%, ${brand.palette.ink} 100%)`,
            }}
          />
        )}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 50%, rgba(17,17,19,0.52) 0%, rgba(17,17,19,0.92) 85%)",
          }}
        />

        <TopWordmark brand={brand} dark />

        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 72px",
            textAlign: "center",
            zIndex: 20,
            opacity: enter,
            transform: `scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
          }}
        >
          <div style={{ marginBottom: 28 }}>
            <HandStamp
              text={slide.stamp ?? "FREE"}
              color={brand.palette.accent}
              fontFamily={brand.typography.mono}
              rotate={-6}
              delay={8}
            />
          </div>

          <div
            style={{
              fontFamily: brand.typography.display,
              fontSize: 94,
              fontWeight: 700,
              lineHeight: 0.98,
              letterSpacing: "-0.03em",
              color: "#F5F2EC",
            }}
          >
            comment
          </div>
          <div
            style={{
              fontFamily: brand.typography.display,
              fontSize: 124,
              fontWeight: 700,
              fontStyle: "italic",
              lineHeight: 0.96,
              letterSpacing: "-0.035em",
              color: brand.palette.accent,
              marginTop: 4,
            }}
          >
            &ldquo;{slide.headline}&rdquo;
          </div>

          {slide.subline && (
            <div
              style={{
                marginTop: 34,
                fontFamily: brand.typography.sans,
                fontSize: 24,
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "rgba(245, 242, 236, 0.9)",
                maxWidth: 740,
                lineHeight: 1.45,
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
            left: 60,
            right: 60,
            bottom: 52 + vPad * 0.7,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 20,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.16em",
              color: "rgba(245, 242, 236, 0.75)",
            }}
          >
            {brand.funnel.followLeft}
          </span>
          <span
            style={{
              fontFamily: brand.typography.sans,
              fontSize: 20,
              color: "rgba(245, 242, 236, 0.68)",
            }}
          >
            {brand.funnel.defaultPsLine}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.16em",
              color: "rgba(245, 242, 236, 0.75)",
            }}
          >
            {brand.funnel.followRight}
          </span>
        </div>

        <FilmGrain opacity={brand.rules.grainOpacity} />
      </AbsoluteFill>
    );
  }

  // 3. STEP CARD / EDITORIAL TEACHING SLIDE (Warm Editorial Paper + Hand-Drawn Step + Animated Widget)
  const stepNum = slide.activeNavIndex !== undefined ? slide.activeNavIndex + 1 : slide.index - 1;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: brand.palette.paper,
        overflow: "hidden",
      }}
    >
      <TopWordmark brand={brand} dark={false} />

      <div
        style={{
          position: "absolute",
          top: 122 + vPad,
          left: 60,
          right: 60,
          bottom: 138 + vPad,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          zIndex: 15,
        }}
      >
        {/* Top Row: Circled Step + Headline + Top-Right Role Emblem */}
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
                <div style={{ marginBottom: 14 }}>
                  <HandCircledStep
                    label={slide.stepBadge}
                    color={brand.palette.accent}
                    fontFamily={brand.typography.mono}
                  />
                </div>
              )}

              <HeadlineText
                headline={slide.headline}
                accentWord={slide.accentWord}
                brand={brand}
                color={brand.palette.ink}
                fontSize={76}
                lineHeight={1.0}
              />

              <HandUnderline
                width={Math.min(580, Math.max(220, slide.headline.length * 33))}
                color={brand.palette.accent}
              />
            </div>

            <RoleEmblem
              stepIndex={Math.max(1, stepNum)}
              brand={brand}
              avatarUrl={avatarSrc}
            />
          </div>

          {slide.body && (
            <div style={{ marginTop: 28, maxWidth: 900 }}>
              <BodyText
                body={slide.body}
                boldPhrase={slide.boldPhrase}
                brand={brand}
                color="#3A3834"
                fontSize={32}
              />
            </div>
          )}
        </div>

        {/* Center / Lower Section: Animated Proof Widget balanced cleanly */}
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            paddingTop: 26,
            paddingBottom: 12,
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

      <FilmGrain opacity={brand.rules.grainOpacity * 0.85} />
    </AbsoluteFill>
  );
};
