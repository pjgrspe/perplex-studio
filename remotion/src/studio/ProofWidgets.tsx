import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { WovenZipTag } from "./EditorialChrome";
import type { BrandTokens, SlideData } from "./types";

/**
 * Museum-Grade Architectural 1px Spec Sheet Card (Clean, Zero Clutter)
 */
const ArchitecturalSpecCard: React.FC<{
  title: string;
  specTag?: string;
  brand: BrandTokens;
  children: React.ReactNode;
}> = ({ title, specTag = "SPEC // VERIFIED", brand, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 20, stiffness: 150 },
  });

  return (
    <div
      style={{
        width: "100%",
        background: brand.palette.surface,
        border: `1px solid ${brand.palette.ink}`,
        transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px)`,
        opacity: enter,
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "13px 24px",
          borderBottom: `1px solid ${brand.palette.border}`,
          background: brand.palette.paper,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 7,
              height: 7,
              background: brand.palette.ink,
              display: "inline-block",
            }}
          />
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.1em",
              color: brand.palette.ink,
              textTransform: "uppercase",
            }}
          >
            {title}
          </span>
        </div>
        <span
          style={{
            fontFamily: brand.typography.mono,
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: "0.14em",
            color: brand.palette.muted,
          }}
        >
          {specTag}
        </span>
      </div>

      <div style={{ padding: "24px 26px" }}>{children}</div>
    </div>
  );
};

export const ProofWidget: React.FC<{
  slide: SlideData;
  brand: BrandTokens;
}> = ({ slide, brand }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (slide.widgetType === "outliers-table" && slide.outliers) {
    return (
      <ArchitecturalSpecCard
        title={slide.widgetTitle ?? "01_brief.json · Outlier angles"}
        specTag="SIGNAL MATRIX"
        brand={brand}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 130px 170px",
            fontFamily: brand.typography.mono,
            fontSize: 13,
            fontWeight: 700,
            color: brand.palette.muted,
            letterSpacing: "0.14em",
            paddingBottom: 12,
            borderBottom: `1px solid ${brand.palette.ink}`,
          }}
        >
          <span>CONCEPT ANGLE</span>
          <span style={{ textAlign: "right" }}>FORMAT</span>
          <span style={{ textAlign: "right" }}>SIGNAL</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {slide.outliers.map((row, idx) => {
            const rowSpring = spring({
              frame: Math.max(0, frame - (10 + idx * 9)),
              fps,
              config: { damping: 20, stiffness: 180 },
            });
            return (
              <div
                key={row.post}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 130px 170px",
                  alignItems: "center",
                  padding: "20px 14px",
                  background: row.highlight ? brand.palette.ink : "transparent",
                  borderBottom: `1px solid ${brand.palette.border}`,
                  opacity: rowSpring,
                  transform: `translateY(${interpolate(rowSpring, [0, 1], [10, 0])}px)`,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.sans,
                    fontSize: 21,
                    fontWeight: row.highlight ? 700 : 500,
                    color: row.highlight ? "#FFFFFF" : brand.palette.ink,
                    paddingRight: 16,
                    letterSpacing: "-0.015em",
                  }}
                >
                  {row.post}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 15,
                    fontWeight: 600,
                    color: row.highlight ? "rgba(255,255,255,0.68)" : brand.palette.muted,
                    textAlign: "right",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.metric}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 15,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    color: row.highlight ? "#FFFFFF" : brand.palette.ink,
                    textAlign: "right",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.highlight ? (
                    <span
                      style={{
                        background: brand.palette.accent,
                        color: "#FFFFFF",
                        padding: "4px 9px",
                      }}
                    >
                      &ldquo;{row.multiplier}&rdquo;
                    </span>
                  ) : (
                    `"${row.multiplier}"`
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </ArchitecturalSpecCard>
    );
  }

  if (slide.widgetType === "brand-spec") {
    const swatches = [
      { hex: brand.palette.paper, label: "GALLERY OFF-WHITE", darkText: true },
      { hex: brand.palette.ink, label: "RUNWAY OBSIDIAN", darkText: false },
      { hex: brand.palette.accent, label: "ZIP-TIE CRIMSON (2%)", darkText: false },
    ];
    const rules = slide.brandRules ?? [
      "One accent word only",
      "Light grain on every frame",
      "Wordmark top center",
      "Zero em dashes",
    ];

    return (
      <ArchitecturalSpecCard
        title={slide.widgetTitle ?? "brand.tokens.json"}
        specTag="SINGLE SOURCE"
        brand={brand}
      >
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <div
            style={{
              background: brand.palette.paper,
              padding: 20,
              border: `1px solid ${brand.palette.border}`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 13,
                fontWeight: 700,
                color: brand.palette.muted,
                letterSpacing: "0.14em",
                marginBottom: 14,
              }}
            >
              TYPOGRAPHY
            </div>
            <div
              style={{
                fontFamily: brand.typography.display,
                fontSize: 38,
                fontWeight: 700,
                letterSpacing: "-0.035em",
                color: brand.palette.ink,
                lineHeight: 0.96,
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              INTER TIGHT
            </div>
            <div
              style={{
                fontFamily: brand.typography.editorial ?? "'Instrument Serif', Georgia, serif",
                fontStyle: "italic",
                fontSize: 38,
                fontWeight: 400,
                color: brand.palette.ink,
                lineHeight: 1.0,
                marginBottom: 10,
              }}
            >
              &ldquo;Instrument Serif&rdquo;
            </div>
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 14,
                fontWeight: 500,
                color: brand.palette.muted,
              }}
            >
              Inter · IBM Plex Mono
            </div>
          </div>

          <div
            style={{
              background: brand.palette.paper,
              padding: 20,
              border: `1px solid ${brand.palette.border}`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 13,
                fontWeight: 700,
                color: brand.palette.muted,
                letterSpacing: "0.14em",
                marginBottom: 12,
              }}
            >
              MONOCHROME PALETTE
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {swatches.map((sw, idx) => {
                const s = spring({
                  frame: Math.max(0, frame - (10 + idx * 7)),
                  fps,
                  config: { damping: 18, stiffness: 180 },
                });
                return (
                  <div
                    key={sw.hex}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 13px",
                      background: sw.hex,
                      border: sw.darkText ? `1px solid ${brand.palette.border}` : "none",
                      opacity: s,
                      transform: `translateX(${interpolate(s, [0, 1], [8, 0])}px)`,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 13,
                        fontWeight: 700,
                        letterSpacing: "0.08em",
                        color: sw.darkText ? brand.palette.ink : "#FFFFFF",
                      }}
                    >
                      {sw.label}
                    </span>
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 13,
                        fontWeight: 600,
                        color: sw.darkText ? brand.palette.muted : "rgba(255,255,255,0.82)",
                      }}
                    >
                      {sw.hex}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            paddingTop: 16,
            borderTop: `1px solid ${brand.palette.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          {rules.map((rule) => (
            <span
              key={rule}
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.06em",
                color: brand.palette.ink,
                background: brand.palette.paper,
                border: `1px solid ${brand.palette.border}`,
                padding: "7px 12px",
                textTransform: "uppercase",
              }}
            >
              &ldquo;{rule}&rdquo;
            </span>
          ))}
        </div>
      </ArchitecturalSpecCard>
    );
  }

  if (slide.widgetType === "copy-linter" && slide.copyLinter) {
    const data = slide.copyLinter;
    const typedChars = Math.floor(
      interpolate(frame, [8, 56], [0, data.hookLine.length], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    );
    const visibleHook = data.hookLine.slice(0, typedChars);

    return (
      <ArchitecturalSpecCard
        title={slide.widgetTitle ?? data.filename}
        specTag="EXIT 0 GATE"
        brand={brand}
      >
        <div
          style={{
            background: brand.palette.paper,
            padding: "24px 26px",
            border: `1px solid ${brand.palette.border}`,
          }}
        >
          <div
            style={{
              display: "inline-block",
              fontFamily: brand.typography.sans,
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              color: brand.palette.ink,
              borderBottom: `2px solid ${brand.palette.ink}`,
              paddingBottom: 5,
              minHeight: 40,
            }}
          >
            {visibleHook}
            {typedChars < data.hookLine.length && (
              <span style={{ color: brand.palette.accent }}>|</span>
            )}
          </div>

          <div
            style={{
              marginTop: 10,
              fontFamily: brand.typography.mono,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.1em",
              color: brand.palette.muted,
              textTransform: "uppercase",
            }}
          >
            ^ {data.hookAnnotation}
          </div>

          <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 8 }}>
            {data.lines.map((line, i) => (
              <div
                key={line}
                style={{
                  fontFamily: brand.typography.sans,
                  fontSize: 20,
                  color: brand.palette.muted,
                  lineHeight: 1.42,
                  opacity: interpolate(frame, [32 + i * 10, 44 + i * 10], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }),
                }}
              >
                {line}
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: 22,
              paddingTop: 16,
              borderTop: `1px solid ${brand.palette.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: "0.1em",
                color: "#FFFFFF",
                background: brand.palette.ink,
                padding: "8px 14px",
                textTransform: "uppercase",
              }}
            >
              {data.statusBadge}
            </span>

            <WovenZipTag text={`"${data.stampText}"`} brand={brand} accent delay={48} />
          </div>
        </div>
      </ArchitecturalSpecCard>
    );
  }

  if (slide.widgetType === "asset-finder" && slide.assetFinder) {
    const data = slide.assetFinder;
    const typedLen = Math.floor(
      interpolate(frame, [6, 52], [0, data.promptText.length], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    );

    return (
      <ArchitecturalSpecCard
        title={slide.widgetTitle ?? "Visual Director · 04_assets"}
        specTag="LOOKBOOK LOCK"
        brand={brand}
      >
        <div
          style={{
            background: brand.palette.paper,
            padding: "18px 20px",
            border: `1px solid ${brand.palette.border}`,
            marginBottom: 16,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ display: "flex", gap: 8 }}>
              {data.pills.map((pill) => (
                <span
                  key={pill}
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 13,
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    color: brand.palette.ink,
                    background: "#FFFFFF",
                    border: `1px solid ${brand.palette.border}`,
                    padding: "4px 10px",
                    textTransform: "uppercase",
                  }}
                >
                  &ldquo;{pill}&rdquo;
                </span>
              ))}
            </div>
            <span
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: "0.12em",
                color: "#FFFFFF",
                background: brand.palette.ink,
                padding: "5px 14px",
                textTransform: "uppercase",
              }}
            >
              GENERATE
            </span>
          </div>

          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 17,
              color: brand.palette.ink,
              minHeight: 50,
              lineHeight: 1.42,
            }}
          >
            {data.promptText.slice(0, typedLen)}
          </div>
        </div>

        <div
          style={{
            background: brand.palette.ink,
            padding: "16px 20px",
          }}
        >
          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "rgba(255,255,255,0.55)",
              marginBottom: 12,
              textTransform: "uppercase",
            }}
          >
            ARCHIVE // {data.folderName}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {data.files.map((f, idx) => {
              const pop = spring({
                frame: Math.max(0, frame - (44 + idx * 7)),
                fps,
                config: { damping: 18, stiffness: 190 },
              });
              return (
                <div
                  key={f.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background: "#161618",
                    border: "1px solid rgba(255,255,255,0.14)",
                    padding: "11px 14px",
                    opacity: pop,
                    transform: `translateY(${interpolate(pop, [0, 1], [8, 0])}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        background: f.color === "#0B0B0C" ? "#F7F7F5" : f.color,
                      }}
                    />
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 16,
                        fontWeight: 600,
                        color: "#F7F7F5",
                      }}
                    >
                      {f.name}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: brand.typography.mono,
                      fontSize: 12,
                      letterSpacing: "0.1em",
                      color: "rgba(255,255,255,0.48)",
                    }}
                  >
                    {f.tag}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </ArchitecturalSpecCard>
    );
  }

  if (slide.widgetType === "render-progress" && slide.renderProgress) {
    const data = slide.renderProgress;
    const progress = interpolate(frame, [8, 114], [0.08, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const currentRenderedFrame = Math.max(1, Math.round(progress * data.totalFrames));

    return (
      <ArchitecturalSpecCard
        title={slide.widgetTitle ?? "Remotion · Code-rendered output"}
        specTag="30 FPS // JSON"
        brand={brand}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginBottom: 14,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 17,
              fontWeight: 700,
              color: brand.palette.ink,
            }}
          >
            $ {data.command}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 18,
              fontWeight: 700,
              color: brand.palette.ink,
            }}
          >
            FRAME {currentRenderedFrame} / {data.totalFrames}
          </span>
        </div>

        <div
          style={{
            width: "100%",
            height: 8,
            background: brand.palette.border,
            overflow: "hidden",
            marginBottom: 22,
          }}
        >
          <div
            style={{
              width: `${progress * 100}%`,
              height: "100%",
              background: brand.palette.ink,
            }}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
          {data.cards.map((card, i) => {
            const unlocked = progress >= (i + 0.5) / data.cards.length;
            return (
              <div
                key={card.label}
                style={{
                  aspectRatio: "4 / 5",
                  background: card.dark ? brand.palette.ink : brand.palette.paper,
                  border: `1px solid ${card.dark ? brand.palette.ink : brand.palette.border}`,
                  padding: 14,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: unlocked ? 1 : 0.35,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: "0.1em",
                    color: card.dark ? "rgba(255,255,255,0.52)" : brand.palette.muted,
                  }}
                >
                  0{i + 1}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.display,
                    fontSize: 16,
                    fontWeight: 800,
                    letterSpacing: "-0.03em",
                    textTransform: "uppercase",
                    lineHeight: 1.05,
                    color: card.dark ? "#F7F7F5" : brand.palette.ink,
                  }}
                >
                  {card.label}
                </span>
              </div>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: `1px solid ${brand.palette.border}`,
            fontFamily: brand.typography.mono,
            fontSize: 14,
            fontWeight: 600,
            color: brand.palette.muted,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>OUT // {data.destination}</span>
          <WovenZipTag
            text={progress >= 0.99 ? "\"READY\"" : "\"RENDERING\""}
            brand={brand}
            accent={progress >= 0.99}
            delay={0}
          />
        </div>
      </ArchitecturalSpecCard>
    );
  }

  return null;
};
