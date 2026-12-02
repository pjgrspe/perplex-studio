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
  GalleryHeader,
  GarmentBarcode,
  GhostPosterType,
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

const GHOST_WORDS: Record<number, string[]> = {
  1: ["01", "STRAT", "EGY"],
  2: ["02", "BRAND", "SPEC"],
  3: ["03", "COPY", "GATE"],
  4: ["04", "LOOK", "BOOK"],
  5: ["05", "CODE", "EDIT"],
};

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

  // 1. COVER HOOK — Clean High-Fashion Lookbook + Ghost Type + Barcode + Inter Tight + Instrument Serif Accent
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

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(10,10,10,0.80) 0%, rgba(10,10,10,0.16) 24%, rgba(10,10,10,0.20) 52%, rgba(10,10,10,0.92) 77%, rgba(10,10,10,0.99) 100%)",
          }}
        />

        {/* Colossal ghost poster lettering */}
        <GhostPosterType
          lines={["PERPLEX", "SYSTEM"]}
          brand={brand}
          color="#FFFFFF"
          opacity={0.075}
          fontSize={250}
          top={240 + vPad * 0.4}
          left={-18}
        />

        <GalleryHeader brand={brand} dark slideIndexLabel={indexTag} />

        {/* Clean top-left c/o credit + top-right garment barcode */}
        <div
          style={{
            position: "absolute",
            top: 114 + vPad * 0.4,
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
              fontSize: 13,
              lineHeight: 1.68,
              letterSpacing: "0.1em",
              color: "rgba(247, 247, 245, 0.85)",
              textTransform: "uppercase",
              borderLeft: `2px solid ${brand.palette.accent}`,
              paddingLeft: 14,
            }}
          >
            <div style={{ fontWeight: 600, color: "#FFFFFF" }}>
              PERPLEX STUDIOS™ c/o AGENT SYSTEMS
            </div>
            <div>{slide.eyebrow ?? "CLAUDE CODE · GEMINI · CODEX"}</div>
            <div style={{ color: "rgba(247,247,245,0.58)" }}>
              {brand.manifesto ?? '"DISRUPT THE ORDINARY"'}
            </div>
          </div>

          <div
            style={{
              background: "rgba(10,10,10,0.72)",
              border: "1px solid rgba(247,247,245,0.28)",
              padding: "10px 14px",
            }}
          >
            <GarmentBarcode
              color="#F7F7F5"
              code="PRX-STUDIO-01"
              fontFamily={brand.typography.mono}
              width={118}
            />
          </div>
        </div>

        {/* Lower third: Inter Tight Bold + Instrument Serif Italic on the 1 accent word */}
        <div
          style={{
            position: "absolute",
            left: 56,
            right: 56,
            bottom: 52 + vPad,
            zIndex: 25,
            transform: `translateY(${interpolate(headlineSnap, [0, 1], [20, 0])}px)`,
            opacity: headlineSnap,
          }}
        >
          <div style={{ marginBottom: 16 }}>
            <WovenZipTag text={'"LOOKBOOK // 001"'} brand={brand} accent delay={6} />
          </div>

          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#F7F7F5"
            fontSize={isReel ? 90 : 84}
            lineHeight={0.93}
            uppercase
            quoteAccent
            editorialAccent
            weight={700}
          />

          <div
            style={{
              marginTop: 26,
              paddingTop: 18,
              borderTop: "1px solid rgba(247,247,245,0.24)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 20,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 16,
                fontWeight: 400,
                color: "rgba(247, 247, 245, 0.80)",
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
                  fontSize: 14,
                  fontWeight: 600,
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

  // 2. CTA CLOSER — Clean Runway Closer + Ghost Poster Type + Barcode + Official Logo + Instrument Serif "STUDIO"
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
              "radial-gradient(circle at 50% 48%, rgba(10,10,10,0.48) 0%, rgba(10,10,10,0.92) 82%)",
          }}
        />

        <GhostPosterType
          lines={["PER", "PLEX", "DROP"]}
          brand={brand}
          color="#FFFFFF"
          opacity={0.055}
          fontSize={310}
          top={140 + vPad * 0.4}
          left={-18}
        />

        <GalleryHeader brand={brand} dark slideIndexLabel={indexTag} />

        {/* Top-right barcode only */}
        <div
          style={{
            position: "absolute",
            top: 114 + vPad * 0.4,
            right: 56,
            zIndex: 22,
          }}
        >
          <GarmentBarcode
            color="rgba(247,247,245,0.72)"
            code="FREE-DROP-001"
            fontFamily={brand.typography.mono}
            width={118}
          />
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
            zIndex: 20,
            opacity: enter,
            transform: `scale(${interpolate(enter, [0, 1], [0.96, 1])})`,
          }}
        >
          <div style={{ marginBottom: 28 }}>
            <PerplexGlobeMark width={212} variant="light" />
          </div>

          <div style={{ marginBottom: 22 }}>
            <WovenZipTag text={`"${slide.stamp ?? "FREE DROP"}"`} brand={brand} accent delay={6} />
          </div>

          <div
            style={{
              fontFamily: brand.typography.display,
              fontSize: 64,
              fontWeight: 600,
              lineHeight: 0.96,
              letterSpacing: "-0.02em",
              color: "rgba(247,247,245,0.68)",
              textTransform: "uppercase",
            }}
          >
            COMMENT
          </div>
          <div
            style={{
              fontFamily: brand.typography.editorial ?? "'Instrument Serif', Georgia, serif",
              fontStyle: "italic",
              fontSize: 178,
              fontWeight: 400,
              lineHeight: 0.88,
              letterSpacing: "-0.02em",
              color: "#FFFFFF",
              marginTop: 4,
            }}
          >
            <span style={{ color: brand.palette.accent, fontStyle: "normal" }}>&ldquo;</span>
            {slide.headline}
            <span style={{ color: brand.palette.accent, fontStyle: "normal" }}>&rdquo;</span>
          </div>

          {slide.subline && (
            <div
              style={{
                marginTop: 32,
                fontFamily: brand.typography.mono,
                fontSize: 16,
                fontWeight: 500,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#FFFFFF",
                borderTop: "1px solid rgba(247,247,245,0.32)",
                borderBottom: "1px solid rgba(247,247,245,0.32)",
                padding: "14px 26px",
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
            bottom: 42 + vPad * 0.65,
            paddingTop: 16,
            borderTop: "1px solid rgba(247,247,245,0.22)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 25,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "#FFFFFF",
            }}
          >
            {brand.funnel.followLeft}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 13,
              fontWeight: 500,
              letterSpacing: "0.08em",
              color: "rgba(247,247,245,0.72)",
            }}
          >
            {brand.funnel.defaultPsLine}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 13,
              fontWeight: 600,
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

  // 3. STEP CARD — Clean High-Fashion Poster: Ghost Type + Official Logo & Barcode Hang-Tag + Crisp Inter Tight + 1px Spec Card
  const stepNum = slide.activeNavIndex !== undefined ? slide.activeNavIndex + 1 : slide.index - 1;
  const ghostLines = GHOST_WORDS[stepNum] ?? [`0${stepNum}`, "PERPLEX"];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: brand.palette.paper,
        overflow: "hidden",
      }}
    >
      {/* Colossal cropped poster ghost typography filling the architectural negative space */}
      <GhostPosterType
        lines={ghostLines}
        brand={brand}
        color={brand.palette.ink}
        opacity={0.058}
        fontSize={275}
        top={215 + vPad * 0.5}
        left={-18}
      />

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
                <div style={{ marginBottom: 14 }}>
                  <WovenZipTag text={`STEP ${slide.stepBadge}`} brand={brand} />
                </div>
              )}

              <HeadlineText
                headline={slide.headline}
                brand={brand}
                color={brand.palette.ink}
                fontSize={76}
                lineHeight={0.94}
                uppercase
                quoteAccent={false}
                editorialAccent={false}
                weight={700}
              />

              <div
                style={{
                  marginTop: 12,
                  fontFamily: brand.typography.mono,
                  fontSize: 12,
                  fontWeight: 500,
                  letterSpacing: "0.14em",
                  color: brand.palette.muted,
                  textTransform: "uppercase",
                }}
              >
                PERPLEX STUDIOS™ c/o MODULE 0{stepNum} // ISOLATED ROLE EXECUTION
              </div>
            </div>

            <HouseColophon stepIndex={Math.max(1, stepNum)} brand={brand} />
          </div>

          {slide.body && (
            <div
              style={{
                marginTop: 22,
                paddingLeft: 18,
                borderLeft: `2px solid ${brand.palette.ink}`,
                maxWidth: 860,
              }}
            >
              <BodyText
                body={slide.body}
                boldPhrase={slide.boldPhrase}
                brand={brand}
                color="#292825"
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
            paddingTop: 24,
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
          swipeLabel={'"SWIPE" →'}
        />
      )}

      <FilmGrain opacity={brand.rules.grainOpacity * 0.85} />
    </AbsoluteFill>
  );
};
