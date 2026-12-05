import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "@perplex/frames";
import { WovenZipTag } from "./EditorialChrome";
import type { BrandTokens, SlideData } from "./types";

/**
 * Dual-Mode Spec HUD Shell:
 * - glass=true (Dark Full-Bleed Flash Lookbook): Smoked-obsidian frosted glass + chrome specular top edge
 * - glass=false (Gallery White Lookbook Plate): Frosted archival paper/white glass overlapping photo plate
 */
const ArchitecturalSpecCard: React.FC<{
  title: string;
  specTag?: string;
  brand: BrandTokens;
  glass?: boolean;
  children: React.ReactNode;
}> = ({ title, specTag = "SPEC // VERIFIED", brand, glass = false, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 20, stiffness: 155 },
  });

  const bg = glass ? "rgba(10, 10, 11, 0.78)" : "rgba(255, 255, 255, 0.94)";
  const borderCol = glass ? "rgba(247, 247, 245, 0.24)" : brand.palette.ink;
  const headerBg = glass ? "rgba(255, 255, 255, 0.05)" : brand.palette.paper;
  const headerBorder = glass ? "rgba(247, 247, 245, 0.14)" : brand.palette.border;
  const titleCol = glass ? "#F7F7F5" : brand.palette.ink;
  const tagCol = glass ? "rgba(247, 247, 245, 0.56)" : brand.palette.muted;

  return (
    <div
      style={{
        width: "100%",
        background: bg,
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: `1px solid ${borderCol}`,
        boxShadow: glass
          ? "0 24px 64px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.22)"
          : "0 18px 46px rgba(10, 10, 10, 0.10)",
        transform: `translateY(${interpolate(enter, [0, 1], [16, 0])}px)`,
        opacity: enter,
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 22px",
          borderBottom: `1px solid ${headerBorder}`,
          background: headerBg,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 7,
              height: 7,
              background: glass ? brand.palette.accent : brand.palette.ink,
              display: "inline-block",
            }}
          />
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "0.12em",
              color: titleCol,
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
            color: tagCol,
          }}
        >
          {specTag}
        </span>
      </div>

      <div style={{ padding: "20px 24px" }}>{children}</div>
    </div>
  );
};

export const ProofWidget: React.FC<{
  slide: SlideData;
  brand: BrandTokens;
  glass?: boolean;
}> = ({ slide, brand, glass = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fg = glass ? "#F7F7F5" : brand.palette.ink;
  const muted = glass ? "rgba(247, 247, 245, 0.58)" : brand.palette.muted;
  const subtleRule = glass ? "rgba(247, 247, 245, 0.14)" : brand.palette.border;
  const innerBg = glass ? "rgba(255, 255, 255, 0.05)" : brand.palette.paper;

  if (slide.widgetType === "outliers-table" && slide.outliers) {
    return (
      <ArchitecturalSpecCard
        title={slide.widgetTitle ?? "01_brief.json · Outlier angles"}
        specTag="SIGNAL MATRIX"
        brand={brand}
        glass={glass}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 125px 165px",
            fontFamily: brand.typography.mono,
            fontSize: 12,
            fontWeight: 600,
            color: muted,
            letterSpacing: "0.14em",
            paddingBottom: 10,
            borderBottom: `1px solid ${glass ? "rgba(247,247,245,0.28)" : brand.palette.ink}`,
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
            const rowBg = row.highlight
              ? glass
                ? "rgba(255, 255, 255, 0.12)"
                : brand.palette.ink
              : "transparent";
            const rowText = row.highlight ? "#FFFFFF" : fg;
            const rowMetric = row.highlight ? "rgba(255,255,255,0.72)" : muted;

            return (
              <div
                key={row.post}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 125px 165px",
                  alignItems: "center",
                  padding: "16px 12px",
                  background: rowBg,
                  borderBottom: `1px solid ${subtleRule}`,
                  opacity: rowSpring,
                  transform: `translateY(${interpolate(rowSpring, [0, 1], [10, 0])}px)`,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.sans,
                    fontSize: 19,
                    fontWeight: row.highlight ? 600 : 400,
                    color: rowText,
                    paddingRight: 14,
                    letterSpacing: "-0.01em",
                  }}
                >
                  {row.post}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 14,
                    fontWeight: 500,
                    color: rowMetric,
                    textAlign: "right",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.metric}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 13,
                    fontWeight: 600,
                    letterSpacing: "0.1em",
                    color: rowText,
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
        specTag="ATELIER SPEC"
        brand={brand}
        glass={glass}
      >
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div
            style={{
              background: innerBg,
              padding: 16,
              border: `1px solid ${subtleRule}`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 12,
                fontWeight: 600,
                color: muted,
                letterSpacing: "0.14em",
                marginBottom: 10,
              }}
            >
              TYPOGRAPHY
            </div>
            <div
              style={{
                fontFamily: brand.typography.display,
                fontSize: 34,
                fontWeight: 700,
                letterSpacing: "-0.035em",
                color: fg,
                lineHeight: 0.96,
                textTransform: "uppercase",
                marginBottom: 6,
              }}
            >
              INTER TIGHT
            </div>
            <div
              style={{
                fontFamily: brand.typography.editorial ?? "'Instrument Serif', Georgia, serif",
                fontStyle: "italic",
                fontSize: 34,
                fontWeight: 400,
                color: fg,
                lineHeight: 1.0,
                marginBottom: 8,
              }}
            >
              &ldquo;Instrument Serif&rdquo;
            </div>
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 13,
                fontWeight: 500,
                color: muted,
              }}
            >
              Inter · IBM Plex Mono
            </div>
          </div>

          <div
            style={{
              background: innerBg,
              padding: 16,
              border: `1px solid ${subtleRule}`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 12,
                fontWeight: 600,
                color: muted,
                letterSpacing: "0.14em",
                marginBottom: 10,
              }}
            >
              MONOCHROME PALETTE
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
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
                      padding: "8px 12px",
                      background: sw.hex,
                      border: sw.darkText ? `1px solid ${brand.palette.border}` : "none",
                      opacity: s,
                      transform: `translateX(${interpolate(s, [0, 1], [8, 0])}px)`,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 12,
                        fontWeight: 600,
                        letterSpacing: "0.08em",
                        color: sw.darkText ? brand.palette.ink : "#FFFFFF",
                      }}
                    >
                      {sw.label}
                    </span>
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 12,
                        fontWeight: 500,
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
            marginTop: 14,
            paddingTop: 14,
            borderTop: `1px solid ${subtleRule}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {rules.map((rule) => (
            <span
              key={rule}
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: "0.06em",
                color: fg,
                background: innerBg,
                border: `1px solid ${subtleRule}`,
                padding: "5px 10px",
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
        glass={glass}
      >
        <div
          style={{
            background: innerBg,
            padding: "20px 22px",
            border: `1px solid ${subtleRule}`,
          }}
        >
          <div
            style={{
              display: "inline-block",
              fontFamily: brand.typography.sans,
              fontSize: 23,
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: fg,
              borderBottom: `2px solid ${glass ? "#FFFFFF" : brand.palette.ink}`,
              paddingBottom: 4,
              minHeight: 36,
            }}
          >
            {visibleHook}
            {typedChars < data.hookLine.length && (
              <span style={{ color: brand.palette.accent }}>|</span>
            )}
          </div>

          <div
            style={{
              marginTop: 8,
              fontFamily: brand.typography.mono,
              fontSize: 13,
              fontWeight: 500,
              letterSpacing: "0.1em",
              color: muted,
              textTransform: "uppercase",
            }}
          >
            ^ {data.hookAnnotation}
          </div>

          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 6 }}>
            {data.lines.map((line, i) => (
              <div
                key={line}
                style={{
                  fontFamily: brand.typography.sans,
                  fontSize: 18,
                  color: muted,
                  lineHeight: 1.4,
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
              marginTop: 18,
              paddingTop: 14,
              borderTop: `1px solid ${subtleRule}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: "0.1em",
                color: glass ? brand.palette.ink : "#FFFFFF",
                background: glass ? "#F7F7F5" : brand.palette.ink,
                padding: "7px 13px",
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
        glass={glass}
      >
        <div
          style={{
            background: innerBg,
            padding: "14px 18px",
            border: `1px solid ${subtleRule}`,
            marginBottom: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
            <div style={{ display: "flex", gap: 8 }}>
              {data.pills.map((pill) => (
                <span
                  key={pill}
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    color: fg,
                    background: glass ? "rgba(255,255,255,0.08)" : "#FFFFFF",
                    border: `1px solid ${subtleRule}`,
                    padding: "3px 9px",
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
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: "0.12em",
                color: "#FFFFFF",
                background: brand.palette.ink,
                padding: "4px 12px",
                textTransform: "uppercase",
              }}
            >
              GENERATE
            </span>
          </div>

          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 15,
              color: fg,
              minHeight: 44,
              lineHeight: 1.4,
            }}
          >
            {data.promptText.slice(0, typedLen)}
          </div>
        </div>

        <div
          style={{
            background: brand.palette.ink,
            padding: "14px 18px",
          }}
        >
          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "rgba(255,255,255,0.55)",
              marginBottom: 10,
              textTransform: "uppercase",
            }}
          >
            ARCHIVE // {data.folderName}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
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
                    padding: "9px 12px",
                    opacity: pop,
                    transform: `translateY(${interpolate(pop, [0, 1], [8, 0])}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                    <div
                      style={{
                        width: 7,
                        height: 7,
                        background: f.color === "#0B0B0C" ? "#F7F7F5" : f.color,
                      }}
                    />
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 14,
                        fontWeight: 500,
                        color: "#F7F7F5",
                      }}
                    >
                      {f.name}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: brand.typography.mono,
                      fontSize: 11,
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
        title={slide.widgetTitle ?? "PERPLEX Render · Code-rendered output"}
        specTag="30 FPS // JSON"
        brand={brand}
        glass={glass}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginBottom: 12,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 16,
              fontWeight: 600,
              color: fg,
            }}
          >
            $ {data.command}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 16,
              fontWeight: 600,
              color: fg,
            }}
          >
            FRAME {currentRenderedFrame} / {data.totalFrames}
          </span>
        </div>

        <div
          style={{
            width: "100%",
            height: 6,
            background: subtleRule,
            overflow: "hidden",
            marginBottom: 18,
          }}
        >
          <div
            style={{
              width: `${progress * 100}%`,
              height: "100%",
              background: glass ? "#FFFFFF" : brand.palette.ink,
            }}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {data.cards.map((card, i) => {
            const unlocked = progress >= (i + 0.5) / data.cards.length;
            return (
              <div
                key={card.label}
                style={{
                  aspectRatio: "4 / 5",
                  background: card.dark
                    ? glass
                      ? "rgba(255,255,255,0.08)"
                      : brand.palette.ink
                    : glass
                      ? "rgba(247,247,245,0.92)"
                      : brand.palette.paper,
                  border: `1px solid ${subtleRule}`,
                  padding: 12,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: unlocked ? 1 : 0.35,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.1em",
                    color: card.dark ? "rgba(255,255,255,0.55)" : brand.palette.muted,
                  }}
                >
                  0{i + 1}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.display,
                    fontSize: 15,
                    fontWeight: 700,
                    letterSpacing: "-0.025em",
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
            marginTop: 16,
            paddingTop: 12,
            borderTop: `1px solid ${subtleRule}`,
            fontFamily: brand.typography.mono,
            fontSize: 13,
            fontWeight: 500,
            color: muted,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>OUT // {data.destination}</span>
          <WovenZipTag
            text={progress >= 0.99 ? '"READY"' : '"RENDERING"'}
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
