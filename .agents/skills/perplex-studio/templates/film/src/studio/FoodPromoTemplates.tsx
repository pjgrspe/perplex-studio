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

const GOLD = "#D4A34A";
const GOLD_SOFT = "rgba(212, 163, 74, 0.48)";
const WARM_CREAM = "#FFFBF2";

/**
 * Bespoke Commerce / Food Promo Templates (`promo-hero`, `promo-menu`, `promo-order`)
 * Warm artisanal editorial food aesthetic — zero streetwear quotes, zero tech monospace jargon.
 */
export const FoodPromoSlide: React.FC<SingleSlideProps> = ({ brand, slide, isReel = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const heroSrc = resolveAsset(slide.assetUrl);
  const secondarySrc = resolveAsset(slide.secondaryAssetUrl);
  const photoFilter = brand.visualAnchor?.photoFilter ?? "none";
  const vPad = isReel ? 120 : 0;

  const zoom = interpolate(frame, [0, 150], [1.01, 1.055], { extrapolateRight: "clamp" });
  const enter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 20, stiffness: 165 },
  });
  const badgePop = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 14, stiffness: 190 },
  });

  const serifFont = brand.typography.editorial ?? "'Instrument Serif', Georgia, serif";

  // 1. PROMO-HERO — Full-Bleed Appetizing Food Hero + Prominent Circular Price Seal
  if (slide.template === "promo-hero") {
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
              objectPosition: "50% 48%",
              filter: photoFilter,
              transform: `scale(${zoom})`,
            }}
          />
        )}

        {/* Warm candlelit rich bottom & top vignettes */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(26,14,11,0.68) 0%, rgba(26,14,11,0.08) 24%, rgba(26,14,11,0.06) 52%, rgba(26,14,11,0.88) 76%, rgba(26,14,11,0.98) 100%)",
          }}
        />

        {/* Delicate heritage antique-gold inset poster frame */}
        <div
          style={{
            position: "absolute",
            inset: 28,
            border: `1.5px solid ${GOLD_SOFT}`,
            pointerEvents: "none",
            zIndex: 20,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 36,
            border: "1px solid rgba(212,163,74,0.22)",
            pointerEvents: "none",
            zIndex: 20,
          }}
        />

        {/* Top Festive Brand Banner */}
        <div
          style={{
            position: "absolute",
            top: 58,
            left: 58,
            right: 58,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            zIndex: 26,
          }}
        >
          <span style={{ color: GOLD, fontSize: 16 }}>&#10022;</span>
          <span
            style={{
              fontFamily: brand.typography.sans,
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: "0.24em",
              textTransform: "uppercase",
              color: WARM_CREAM,
            }}
          >
            {slide.eyebrow ?? `${brand.brandName} · CHRISTMAS SPECIAL`}
          </span>
          <span style={{ color: GOLD, fontSize: 16 }}>&#10022;</span>
        </div>

        {/* Unmistakable Circular Price Seal Badge (Upper Right) */}
        {slide.priceBadge && (
          <div
            style={{
              position: "absolute",
              top: 122 + vPad * 0.4,
              right: 62,
              width: 214,
              height: 214,
              borderRadius: "50%",
              background: brand.palette.accent,
              border: `3px solid ${GOLD}`,
              boxShadow: "0 18px 44px rgba(0,0,0,0.52)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              zIndex: 30,
              transform: `rotate(6deg) scale(${interpolate(badgePop, [0, 1], [0.78, 1])})`,
              opacity: badgePop,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 8,
                borderRadius: "50%",
                border: "1px dashed rgba(255,251,242,0.55)",
              }}
            />
            <span
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: "#FBE5B8",
              }}
            >
              {slide.priceSub ?? "ONLY"}
            </span>
            <span
              style={{
                fontFamily: brand.typography.display,
                fontSize: 74,
                fontWeight: 700,
                lineHeight: 0.96,
                letterSpacing: "-0.03em",
                color: "#FFFFFF",
                margin: "2px 0",
              }}
            >
              {slide.priceBadge}
            </span>
            <span
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: "rgba(255,251,242,0.92)",
              }}
            >
              {slide.priceUnit ?? "PER ORDER"}
            </span>
          </div>
        )}

        {/* Bottom Warm Heritage Headline & Appetite Copy */}
        <div
          style={{
            position: "absolute",
            left: 62,
            right: 62,
            bottom: 64 + vPad,
            zIndex: 28,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [18, 0])}px)`,
          }}
        >
          <h1
            style={{
              margin: 0,
              fontFamily: serifFont,
              fontSize: isReel ? 114 : 108,
              fontWeight: 400,
              lineHeight: 0.92,
              letterSpacing: "-0.015em",
              color: WARM_CREAM,
              textShadow: "0 4px 24px rgba(0,0,0,0.45)",
            }}
          >
            {slide.headline}
          </h1>

          {slide.body && (
            <p
              style={{
                margin: "18px 0 0 0",
                fontFamily: brand.typography.sans,
                fontSize: 27,
                fontWeight: 400,
                lineHeight: 1.38,
                color: "rgba(255,251,242,0.9)",
                maxWidth: 780,
              }}
            >
              {slide.body}
            </p>
          )}

          <div
            style={{
              marginTop: 28,
              paddingTop: 20,
              borderTop: `1px solid ${GOLD_SOFT}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 18,
                fontWeight: 500,
                color: "#F2D399",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {slide.subline ?? "Steamed Fresh Every Evening"}
            </span>

            {!isReel && (
              <span
                style={{
                  fontFamily: brand.typography.sans,
                  fontSize: 16,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "#1E100C",
                  background: GOLD,
                  padding: "11px 22px",
                }}
              >
                {slide.swipeLabel ?? "MENU & ORDER →"}
              </span>
            )}
          </div>
        </div>

        <FilmGrain opacity={0.03} />
      </AbsoluteFill>
    );
  }

  // 2. PROMO-MENU — Warm Cream Heritage Holiday Menu & Box Deals Card
  if (slide.template === "promo-menu") {
    const items = slide.menuItems ?? [];

    return (
      <AbsoluteFill style={{ backgroundColor: brand.palette.paper, overflow: "hidden" }}>
        {/* Double Antique Gold Frame */}
        <div
          style={{
            position: "absolute",
            inset: 26,
            border: `2px solid ${GOLD}`,
            pointerEvents: "none",
            zIndex: 20,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 34,
            border: "1px solid rgba(179,27,69,0.22)",
            pointerEvents: "none",
            zIndex: 20,
          }}
        />

        <div
          style={{
            position: "absolute",
            top: 62 + vPad * 0.4,
            left: 64,
            right: 64,
            bottom: 60 + vPad * 0.4,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            zIndex: 24,
          }}
        >
          {/* Centered Warm Heritage Menu Title */}
          <div style={{ textAlign: "center", opacity: enter }}>
            <div
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.24em",
                textTransform: "uppercase",
                color: brand.palette.accent,
                marginBottom: 8,
              }}
            >
              ✦ {slide.eyebrow ?? `${brand.brandName} · CHRISTMAS MENU`} ✦
            </div>
            <h1
              style={{
                margin: 0,
                fontFamily: serifFont,
                fontSize: 84,
                fontWeight: 400,
                lineHeight: 0.95,
                color: brand.palette.ink,
              }}
            >
              {slide.headline}
            </h1>
            {slide.subline && (
              <div
                style={{
                  marginTop: 10,
                  fontFamily: brand.typography.sans,
                  fontSize: 22,
                  color: brand.palette.muted,
                }}
              >
                {slide.subline}
              </div>
            )}
          </div>

          {/* Side-by-Side Appetizing Food Craft Photographs */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: secondarySrc ? "1fr 1fr" : "1fr",
              gap: 20,
              height: isReel ? 520 : 410,
            }}
          >
            {heroSrc && (
              <div
                style={{
                  position: "relative",
                  overflow: "hidden",
                  border: `1.5px solid ${GOLD}`,
                  boxShadow: "0 14px 30px rgba(35,20,16,0.12)",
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
                {slide.photoCaptionLeft && (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: 0,
                      padding: "28px 18px 14px",
                      background:
                        "linear-gradient(180deg, rgba(26,14,11,0) 0%, rgba(26,14,11,0.88) 100%)",
                      fontFamily: brand.typography.sans,
                      fontSize: 17,
                      fontWeight: 600,
                      color: WARM_CREAM,
                      letterSpacing: "0.03em",
                    }}
                  >
                    {slide.photoCaptionLeft}
                  </div>
                )}
              </div>
            )}

            {secondarySrc && (
              <div
                style={{
                  position: "relative",
                  overflow: "hidden",
                  border: `1.5px solid ${GOLD}`,
                  boxShadow: "0 14px 30px rgba(35,20,16,0.12)",
                }}
              >
                <Img
                  src={secondarySrc}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    filter: photoFilter,
                    transform: `scale(${zoom})`,
                  }}
                />
                {slide.photoCaptionRight && (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: 0,
                      padding: "28px 18px 14px",
                      background:
                        "linear-gradient(180deg, rgba(26,14,11,0) 0%, rgba(26,14,11,0.88) 100%)",
                      fontFamily: brand.typography.sans,
                      fontSize: 17,
                      fontWeight: 600,
                      color: WARM_CREAM,
                      letterSpacing: "0.03em",
                    }}
                  >
                    {slide.photoCaptionRight}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Itemized Christmas Menu & Pricing Rows */}
          <div
            style={{
              background: "#FFFFFF",
              border: `1px solid ${brand.palette.border}`,
              padding: "28px 32px",
              display: "flex",
              flexDirection: "column",
              gap: 20,
              boxShadow: "0 10px 26px rgba(35,20,16,0.06)",
            }}
          >
            {items.map((item, idx) => (
              <div
                key={item.name}
                style={{
                  paddingBottom: idx < items.length - 1 ? 18 : 0,
                  borderBottom:
                    idx < items.length - 1 ? "1px dashed rgba(122,106,110,0.32)" : "none",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    gap: 16,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span
                      style={{
                        fontFamily: brand.typography.display,
                        fontSize: 30,
                        fontWeight: 700,
                        color: brand.palette.ink,
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {item.name}
                    </span>
                    {item.tag && (
                      <span
                        style={{
                          fontFamily: brand.typography.sans,
                          fontSize: 12,
                          fontWeight: 600,
                          letterSpacing: "0.1em",
                          textTransform: "uppercase",
                          color: "#FFFFFF",
                          background: brand.palette.accent,
                          padding: "4px 10px",
                        }}
                      >
                        {item.tag}
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      fontFamily: brand.typography.display,
                      fontSize: 36,
                      fontWeight: 700,
                      color: brand.palette.accent,
                      flexShrink: 0,
                    }}
                  >
                    {item.price}
                  </span>
                </div>
                {item.detail && (
                  <div
                    style={{
                      marginTop: 5,
                      fontFamily: brand.typography.sans,
                      fontSize: 20,
                      color: brand.palette.muted,
                      lineHeight: 1.35,
                    }}
                  >
                    {item.detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <FilmGrain opacity={0.025} />
      </AbsoluteFill>
    );
  }

  // 3. PROMO-ORDER — Warm "How to Order Tonight" Conversion Closer
  const steps = slide.orderSteps ?? [];
  return (
    <AbsoluteFill style={{ backgroundColor: brand.palette.ink, overflow: "hidden" }}>
      {/* Upper 44% Appetizing Festive Serving Tray Photo */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: isReel ? "44%" : "45%",
          overflow: "hidden",
          borderBottom: `3px solid ${GOLD}`,
        }}
      >
        {heroSrc && (
          <Img
            src={heroSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "50% 54%",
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
              "linear-gradient(180deg, rgba(26,14,11,0.45) 0%, rgba(26,14,11,0) 30%, rgba(26,14,11,0.3) 100%)",
          }}
        />
        {slide.priceBadge && (
          <div
            style={{
              position: "absolute",
              top: 36,
              right: 44,
              background: brand.palette.accent,
              border: `2px solid ${GOLD}`,
              padding: "10px 22px",
              fontFamily: brand.typography.display,
              fontSize: 28,
              fontWeight: 700,
              color: "#FFFFFF",
              letterSpacing: "0.02em",
              boxShadow: "0 10px 26px rgba(0,0,0,0.4)",
            }}
          >
            {slide.priceBadge}
          </div>
        )}
      </div>

      {/* Lower 55% Warm Deep Espresso-Crimson Order Instructions Card */}
      <div
        style={{
          position: "absolute",
          top: isReel ? "46%" : "47%",
          left: 56,
          right: 56,
          bottom: 48 + vPad * 0.4,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          zIndex: 24,
          opacity: enter,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: brand.typography.sans,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: GOLD,
              marginBottom: 8,
            }}
          >
            ✦ {slide.eyebrow ?? "ORDER TONIGHT'S FRESH BATCH"} ✦
          </div>
          <h1
            style={{
              margin: 0,
              fontFamily: serifFont,
              fontSize: 74,
              fontWeight: 400,
              lineHeight: 0.96,
              color: WARM_CREAM,
            }}
          >
            {slide.headline}
          </h1>
        </div>

        {/* Clean Numbered Ordering Steps */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {steps.map((step, idx) => (
            <div key={step} style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  border: `2px solid ${GOLD}`,
                  color: GOLD,
                  fontFamily: brand.typography.display,
                  fontSize: 22,
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {idx + 1}
              </div>
              <span
                style={{
                  fontFamily: brand.typography.sans,
                  fontSize: 25,
                  fontWeight: 500,
                  color: "rgba(255,251,242,0.92)",
                  lineHeight: 1.3,
                }}
              >
                {step}
              </span>
            </div>
          ))}
        </div>

        {/* Bold Festive CTA Strip */}
        <div>
          <div
            style={{
              background: brand.palette.accent,
              border: `2px solid ${GOLD}`,
              padding: "22px 28px",
              textAlign: "center",
              fontFamily: brand.typography.display,
              fontSize: 32,
              fontWeight: 700,
              letterSpacing: "0.02em",
              color: "#FFFFFF",
              boxShadow: "0 14px 32px rgba(0,0,0,0.35)",
            }}
          >
            {slide.ctaBanner ?? `COMMENT "${slide.ctaKeyword ?? "ORDER"}" TO RESERVE`}
          </div>

          <div
            style={{
              marginTop: 18,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontFamily: brand.typography.sans,
              fontSize: 16,
              color: "rgba(255,251,242,0.68)",
            }}
          >
            <span>{brand.brandName} · Christmas Season</span>
            <span style={{ color: GOLD }}>{brand.funnel.defaultPsLine}</span>
          </div>
        </div>
      </div>

      <FilmGrain opacity={0.03} />
    </AbsoluteFill>
  );
};
