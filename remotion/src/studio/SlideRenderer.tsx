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
  CircularArchiveStamp,
  DiagonalRunwayTrim,
  FilmGrain,
  GalleryHeader,
  GarmentBarcode,
  GhostPosterType,
  HalftoneField,
  HeadlineText,
  HouseColophon,
  PerplexGlobeMark,
  ProgressNavBar,
  VerticalSideRail,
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

  // 1. COVER HOOK SLIDE — Maximalist High-Fashion Lookbook Poster (Off-White × PRESSURE × BOHDI)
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

        {/* Editorial contrast wash */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(10,10,10,0.82) 0%, rgba(10,10,10,0.18) 25%, rgba(10,10,10,0.22) 52%, rgba(10,10,10,0.92) 77%, rgba(10,10,10,0.99) 100%)",
          }}
        />

        {/* Colossal ghost poster letterforms bleeding softly across the concrete */}
        <GhostPosterType
          lines={["PERPLEX", "SYSTEM"]}
          brand={brand}
          color="#FFFFFF"
          opacity={0.075}
          fontSize={220}
          top={260 + vPad * 0.4}
          left={-18}
        />

        {/* Subtle halftone dot matrix accent in upper right */}
        <HalftoneField
          width={240}
          height={240}
          color="#FFFFFF"
          opacity={0.14}
          style={{ position: "absolute", top: 110 + vPad * 0.3, right: 48, zIndex: 12 }}
        />

        {/* Vertical rotated side-rail credits */}
        <VerticalSideRail
          text="PERPLEX STUDIOS™ // FW26 // ARCHIVAL AGENT KIT // CAT.001"
          brand={brand}
          dark
          side="left"
        />
        <VerticalSideRail
          text="CLAUDE CODE · GEMINI · CODEX · CURSOR // DISRUPT THE ORDINARY"
          brand={brand}
          dark
          side="right"
        />

        <GalleryHeader brand={brand} dark slideIndexLabel={indexTag} />

        {/* Off-White™ industrial c/o spec block + monochrome diagonal runway bar + tags */}
        <div
          style={{
            position: "absolute",
            top: 114 + vPad * 0.4,
            left: 58,
            right: 58,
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
              lineHeight: 1.65,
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

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10 }}>
            <DiagonalRunwayTrim width={132} height={11} dark />
            {slide.pills && slide.pills.length > 0 && (
              <div style={{ display: "flex", gap: 8 }}>
                {slide.pills.map((pill) => (
                  <span
                    key={pill}
                    style={{
                      fontFamily: brand.typography.mono,
                      fontSize: 12,
                      fontWeight: 500,
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      color: "#FFFFFF",
                      border: "1px solid rgba(247,247,245,0.38)",
                      padding: "4px 10px",
                      background: "rgba(10,10,10,0.62)",
                    }}
                  >
                    {pill}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Floating editorial inset callout + circular archive stamp (PRESSURE / HSO poster DNA) */}
        <div
          style={{
            position: "absolute",
            right: 62,
            top: 470 + vPad * 0.5,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 14,
            zIndex: 24,
          }}
        >
          <CircularArchiveStamp
            topText="PERPLEX"
            centerText="001"
            bottomText="EDITION"
            color="#F7F7F5"
            bg="rgba(10,10,10,0.68)"
            fontFamily={brand.typography.mono}
            size={112}
            rotate={8}
          />
          <div
            style={{
              background: "rgba(10,10,10,0.82)",
              border: "1px solid rgba(247,247,245,0.32)",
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

        {/* Lower third: Colossal tight Inter Tight headline + surgical zip-tie tag */}
        <div
          style={{
            position: "absolute",
            left: 58,
            right: 58,
            bottom: 52 + vPad,
            zIndex: 25,
            transform: `translateY(${interpolate(headlineSnap, [0, 1], [20, 0])}px)`,
            opacity: headlineSnap,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <WovenZipTag text={'"LOOKBOOK // 001"'} brand={brand} accent delay={6} />
            <DiagonalRunwayTrim width={92} height={8} dark opacity={0.65} />
          </div>

          <HeadlineText
            headline={slide.headline}
            accentWord={slide.accentWord}
            brand={brand}
            color="#F7F7F5"
            fontSize={isReel ? 74 : 68}
            lineHeight={0.95}
            uppercase
            quoteAccent
            editorialAccent
            weight={800}
          />

          <div
            style={{
              marginTop: 26,
              paddingTop: 18,
              borderTop: "1px solid rgba(247,247,245,0.28)",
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
                letterSpacing: "0.02em",
                color: "rgba(247, 247, 245, 0.82)",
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

  // 2. CTA CLOSER SLIDE — Maximalist Runway Poster Drop Closer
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

        {/* Colossal ghost poster letterforms spanning canvas */}
        <GhostPosterType
          lines={["PER", "PLEX", "DROP"]}
          brand={brand}
          color="#FFFFFF"
          opacity={0.055}
          fontSize={290}
          top={140 + vPad * 0.4}
          left={-18}
        />

        <HalftoneField
          width={260}
          height={260}
          color="#FFFFFF"
          opacity={0.12}
          style={{ position: "absolute", bottom: 110 + vPad * 0.4, left: 48, zIndex: 8 }}
        />

        <VerticalSideRail
          text="PERPLEX STUDIOS™ // FREE STARTER KIT // CLAUDE · GEMINI · CODEX"
          brand={brand}
          dark
          side="left"
        />
        <VerticalSideRail
          text="COMMENT STUDIO FOR INSTANT ACCESS // ©2026 PERPLEX THE WORLD™"
          brand={brand}
          dark
          side="right"
        />

        <GalleryHeader brand={brand} dark slideIndexLabel={indexTag} />

        {/* Top-right diagonal runway stripe + garment barcode */}
        <div
          style={{
            position: "absolute",
            top: 114 + vPad * 0.4,
            right: 58,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 10,
            zIndex: 22,
          }}
        >
          <DiagonalRunwayTrim width={140} height={10} dark />
          <GarmentBarcode
            color="rgba(247,247,245,0.75)"
            code="FREE-DROP-001"
            fontFamily={brand.typography.mono}
            width={118}
          />
        </div>

        {/* Top-left c/o stencil */}
        <div
          style={{
            position: "absolute",
            top: 114 + vPad * 0.4,
            left: 58,
            fontFamily: brand.typography.mono,
            fontSize: 12,
            lineHeight: 1.7,
            letterSpacing: "0.12em",
            color: "rgba(247,247,245,0.68)",
            textTransform: "uppercase",
            zIndex: 22,
          }}
        >
          <div style={{ color: "#FFFFFF", fontWeight: 600 }}>ARCHIVE ACCESS</div>
          <div>6 ROLES + COPY LINTER</div>
          <div>REMOTION CODE ENGINE</div>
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
              fontSize: 56,
              fontWeight: 700,
              lineHeight: 1.0,
              letterSpacing: "0.08em",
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
                border: "1px solid rgba(247,247,245,0.34)",
                background: "rgba(10,10,10,0.72)",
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
            left: 58,
            right: 58,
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

  // 3. STEP CARD — Maximalist Layered High-Fashion Print Poster (Colossal Ghost Type + Side Rails + Halftone + Barcode + Overlapping Seal)
  const stepNum = slide.activeNavIndex !== undefined ? slide.activeNavIndex + 1 : slide.index - 1;
  const ghostLines = GHOST_WORDS[stepNum] ?? [`0${stepNum}`, "PERPLEX"];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: brand.palette.paper,
        overflow: "hidden",
      }}
    >
      {/* Subtle architectural poster background grid lines */}
      <div
        style={{
          position: "absolute",
          top: 96,
          bottom: 96,
          left: "50%",
          width: 1,
          background: "rgba(10,10,10,0.06)",
          zIndex: 2,
          pointerEvents: "none",
        }}
      />

      {/* Colossal cropped poster typography bleeding behind the middle zone (PRESSURE / BOHDI energy) */}
      <GhostPosterType
        lines={ghostLines}
        brand={brand}
        color={brand.palette.ink}
        opacity={0.055}
        fontSize={245}
        top={235 + vPad * 0.5}
        left={-18}
      />

      {/* Halftone print dot matrix texture fields */}
      <HalftoneField
        width={290}
        height={170}
        color={brand.palette.ink}
        opacity={0.13}
        style={{ position: "absolute", top: 315 + vPad * 0.5, right: 54, zIndex: 5 }}
      />
      <HalftoneField
        width={210}
        height={130}
        color={brand.palette.ink}
        opacity={0.11}
        style={{ position: "absolute", bottom: 112 + vPad * 0.5, left: 54, zIndex: 5 }}
      />

      {/* Vertical rotated side-rail credits */}
      <VerticalSideRail
        text={`PERPLEX STUDIOS™ // STEP 0${stepNum} OF 05 // ARCHIVAL WORKFLOW SPEC`}
        brand={brand}
        dark={false}
        side="left"
      />
      <VerticalSideRail
        text="320 GSM PRINT SYSTEM // 30 FPS CODE RENDER // ZERO GENERIC AI SLOP"
        brand={brand}
        dark={false}
        side="right"
      />

      <GalleryHeader brand={brand} dark={false} slideIndexLabel={indexTag} />

      <div
        style={{
          position: "absolute",
          top: 114 + vPad,
          left: 58,
          right: 58,
          bottom: 116 + vPad,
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
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                {slide.stepBadge && <WovenZipTag text={`STEP ${slide.stepBadge}`} brand={brand} />}
                <DiagonalRunwayTrim width={74} height={8} dark={false} />
              </div>

              <HeadlineText
                headline={slide.headline}
                brand={brand}
                color={brand.palette.ink}
                fontSize={slide.headline.length > 12 ? 56 : 68}
                lineHeight={0.94}
                uppercase
                quoteAccent={false}
                editorialAccent={false}
                weight={800}
              />

              {/* Off-White c/o technical micro-caption under headline */}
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
                maxWidth: 850,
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

        {/* Layered Spec Sheet + Overlapping Circular Archival Stamp (maximalist poster depth) */}
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            paddingTop: 24,
            paddingBottom: 12,
            position: "relative",
          }}
        >
          <div style={{ width: "100%", position: "relative" }}>
            <ProofWidget slide={slide} brand={brand} />

            {/* Overlapping circular archival print seal perched cleanly above right corner */}
            <div
              style={{
                position: "absolute",
                top: -86,
                right: 16,
                zIndex: 30,
              }}
            >
              <CircularArchiveStamp
                topText="PERPLEX"
                centerText={`0${stepNum}/05`}
                bottomText="VERIFIED"
                color={stepNum % 2 === 1 ? brand.palette.accent : brand.palette.ink}
                bg={brand.palette.paper}
                fontFamily={brand.typography.mono}
                size={98}
                rotate={stepNum % 2 === 0 ? -9 : 8}
              />
            </div>
          </div>
        </div>

        {/* Bottom archival runway stripe accent strip above nav */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 4,
          }}
        >
          <DiagonalRunwayTrim width={180} height={8} dark={false} opacity={0.85} />
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.18em",
              color: brand.palette.muted,
              textTransform: "uppercase",
            }}
          >
            &ldquo;DISRUPT THE ORDINARY&rdquo; // FW26 SPEC SHEET
          </span>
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

      <FilmGrain opacity={brand.rules.grainOpacity * 0.9} />
    </AbsoluteFill>
  );
};
