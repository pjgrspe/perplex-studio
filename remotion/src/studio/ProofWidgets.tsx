import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { RisographStamp } from "./EditorialChrome";
import type { BrandTokens, SlideData } from "./types";

/**
 * Swiss Print / Zine Hard-Bordered Card Shell
 * Crisp 2.5px solid ink border + flat 8px print offset shadow (ZERO soft SaaS blur)
 */
const PrintCardShell: React.FC<{
  title: string;
  specTag?: string;
  brand: BrandTokens;
  children: React.ReactNode;
  dark?: boolean;
}> = ({ title, specTag = "SPEC // VERIFIED", brand, children, dark = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 18, stiffness: 180 },
  });

  const borderCol = dark ? "#F7F5EF" : brand.palette.ink;

  return (
    <div
      style={{
        width: "100%",
        background: dark ? brand.palette.darkSurface : brand.palette.surface,
        border: `2.5px solid ${borderCol}`,
        boxShadow: dark
          ? `9px 9px 0px ${brand.palette.accent}`
          : `9px 9px 0px ${brand.palette.ink}`,
        transform: `translateY(${interpolate(enter, [0, 1], [18, 0])}px)`,
        opacity: enter,
        position: "relative",
      }}
    >
      {/* Swiss tabular header bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 22px",
          background: dark ? brand.palette.accent : brand.palette.ink,
          color: "#F7F5EF",
          borderBottom: `2px solid ${borderCol}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 10,
              height: 10,
              background: dark ? brand.palette.ink : brand.palette.accent,
            }}
          />
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 17,
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            {title}
          </span>
        </div>
        <span
          style={{
            fontFamily: brand.typography.mono,
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: "0.1em",
            opacity: 0.85,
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
  const spotCyan = brand.palette.spotCyan ?? "#1D8FE1";

  if (slide.widgetType === "outliers-table" && slide.outliers) {
    return (
      <PrintCardShell
        title={slide.widgetTitle ?? "01_brief.json · Outlier angles"}
        specTag="SIGNAL MATRIX"
        brand={brand}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 135px 175px",
            fontFamily: brand.typography.mono,
            fontSize: 15,
            fontWeight: 800,
            color: brand.palette.muted,
            letterSpacing: "0.1em",
            paddingBottom: 10,
            borderBottom: `2px solid ${brand.palette.ink}`,
          }}
        >
          <span>HOOK ANGLE</span>
          <span style={{ textAlign: "right" }}>FORMAT</span>
          <span style={{ textAlign: "right" }}>SIGNAL</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 14 }}>
          {slide.outliers.map((row, idx) => {
            const rowSpring = spring({
              frame: Math.max(0, frame - (10 + idx * 9)),
              fps,
              config: { damping: 18, stiffness: 210 },
            });
            return (
              <div
                key={row.post}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 135px 175px",
                  alignItems: "center",
                  padding: "16px 16px",
                  background: row.highlight ? brand.palette.ink : "#FFFFFF",
                  border: `2px solid ${brand.palette.ink}`,
                  boxShadow: row.highlight ? `5px 5px 0px ${brand.palette.accent}` : "none",
                  opacity: rowSpring,
                  transform: `translateY(${interpolate(rowSpring, [0, 1], [12, 0])}px)`,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.sans,
                    fontSize: 22,
                    fontWeight: 700,
                    color: row.highlight ? "#F7F5EF" : brand.palette.ink,
                    paddingRight: 14,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {row.post}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 17,
                    fontWeight: 700,
                    color: row.highlight ? "rgba(247,245,239,0.72)" : brand.palette.muted,
                    textAlign: "right",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.metric}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 19,
                    fontWeight: 900,
                    color: row.highlight ? brand.palette.accent : brand.palette.ink,
                    textAlign: "right",
                    whiteSpace: "nowrap",
                  }}
                >
                  [{row.multiplier}]
                </span>
              </div>
            );
          })}
        </div>
      </PrintCardShell>
    );
  }

  if (slide.widgetType === "brand-spec") {
    const swatches = [
      { hex: brand.palette.paper, label: "XEROX CHALK", darkText: true },
      { hex: brand.palette.ink, label: "ASPHALT INK", darkText: false },
      { hex: brand.palette.accent, label: "SIGNAL VERMILION", darkText: false },
    ];
    const rules = slide.brandRules ?? [
      "One accent word only",
      "Light grain on every frame",
      "Wordmark top center",
      "Zero em dashes",
    ];

    return (
      <PrintCardShell
        title={slide.widgetTitle ?? "brand.tokens.json"}
        specTag="SINGLE SOURCE"
        brand={brand}
      >
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
          <div
            style={{
              background: "#FFFFFF",
              padding: 18,
              border: `2px solid ${brand.palette.ink}`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 14,
                fontWeight: 800,
                color: brand.palette.muted,
                letterSpacing: "0.1em",
                marginBottom: 10,
              }}
            >
              TYPOGRAPHY DNA
            </div>
            <div
              style={{
                fontFamily: brand.typography.display,
                fontSize: 38,
                fontWeight: 900,
                letterSpacing: "-0.055em",
                color: brand.palette.ink,
                lineHeight: 0.94,
                textTransform: "uppercase",
                marginBottom: 12,
              }}
            >
              TIGHT GROTESQUE
            </div>
            <div
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 20,
                fontWeight: 700,
                color: brand.palette.muted,
                marginBottom: 6,
              }}
            >
              Swiss Editorial Sans
            </div>
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 17,
                fontWeight: 700,
                color: brand.palette.accent,
              }}
            >
              Cascadia / JetBrains Mono
            </div>
          </div>

          <div
            style={{
              background: "#FFFFFF",
              padding: 18,
              border: `2px solid ${brand.palette.ink}`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 14,
                fontWeight: 800,
                color: brand.palette.muted,
                letterSpacing: "0.1em",
                marginBottom: 10,
              }}
            >
              3-INK PRINT PALETTE
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              {swatches.map((sw, idx) => {
                const s = spring({
                  frame: Math.max(0, frame - (10 + idx * 7)),
                  fps,
                  config: { damping: 16, stiffness: 200 },
                });
                return (
                  <div
                    key={sw.hex}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "9px 12px",
                      background: sw.hex,
                      border: `2px solid ${brand.palette.ink}`,
                      opacity: s,
                      transform: `translateX(${interpolate(s, [0, 1], [10, 0])}px)`,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 15,
                        fontWeight: 800,
                        color: sw.darkText ? brand.palette.ink : "#F7F5EF",
                      }}
                    >
                      {sw.label}
                    </span>
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 15,
                        fontWeight: 700,
                        color: sw.darkText ? brand.palette.muted : "rgba(247,245,239,0.88)",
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
            marginTop: 16,
            background: "#FFFFFF",
            padding: "14px 18px",
            border: `2px solid ${brand.palette.ink}`,
          }}
        >
          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 14,
              fontWeight: 800,
              color: brand.palette.muted,
              letterSpacing: "0.1em",
              marginBottom: 10,
            }}
          >
            HARD PRINT RULES
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 9 }}>
            {rules.map((rule, idx) => (
              <span
                key={rule}
                style={{
                  fontFamily: brand.typography.mono,
                  fontSize: 16,
                  fontWeight: 800,
                  color: idx === 0 ? "#F7F5EF" : brand.palette.ink,
                  background: idx === 0 ? spotCyan : brand.palette.paper,
                  border: `1.5px solid ${brand.palette.ink}`,
                  padding: "6px 12px",
                  textTransform: "uppercase",
                }}
              >
                {rule}
              </span>
            ))}
          </div>
        </div>
      </PrintCardShell>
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
      <PrintCardShell
        title={slide.widgetTitle ?? data.filename}
        specTag="EXIT 0 REQUIRED"
        brand={brand}
      >
        <div
          style={{
            background: "#FFFFFF",
            padding: "22px 24px",
            border: `2px solid ${brand.palette.ink}`,
            position: "relative",
          }}
        >
          <div
            style={{
              display: "inline-block",
              fontFamily: brand.typography.sans,
              fontSize: 27,
              fontWeight: 800,
              letterSpacing: "-0.03em",
              color: brand.palette.ink,
              borderBottom: `4px solid ${brand.palette.accent}`,
              paddingBottom: 4,
              minHeight: 40,
            }}
          >
            {visibleHook}
            {typedChars < data.hookLine.length && (
              <span style={{ color: brand.palette.accent }}>_</span>
            )}
          </div>

          <div
            style={{
              marginTop: 10,
              fontFamily: brand.typography.mono,
              fontSize: 16,
              fontWeight: 800,
              color: spotCyan,
              textTransform: "uppercase",
            }}
          >
            ^ {data.hookAnnotation}
          </div>

          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 9 }}>
            {data.lines.map((line, i) => (
              <div
                key={line}
                style={{
                  fontFamily: brand.typography.sans,
                  fontSize: 21,
                  fontWeight: 500,
                  color: brand.palette.muted,
                  lineHeight: 1.38,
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
              borderTop: `2px dashed ${brand.palette.ink}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 17,
                fontWeight: 800,
                color: "#F7F5EF",
                background: brand.palette.ink,
                border: `2px solid ${brand.palette.ink}`,
                boxShadow: `4px 4px 0px ${spotCyan}`,
                padding: "8px 14px",
                textTransform: "uppercase",
              }}
            >
              {data.statusBadge}
            </div>
            <RisographStamp
              text={data.stampText}
              color={brand.palette.accent}
              fontFamily={brand.typography.mono}
              rotate={-5}
              delay={48}
            />
          </div>
        </div>
      </PrintCardShell>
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
      <PrintCardShell
        title={slide.widgetTitle ?? "Visual Director · 04_assets"}
        specTag="PRINT LOCKED"
        brand={brand}
      >
        <div
          style={{
            background: "#FFFFFF",
            padding: "16px 20px",
            border: `2px solid ${brand.palette.ink}`,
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
                    fontSize: 14,
                    fontWeight: 800,
                    color: brand.palette.ink,
                    background: brand.palette.paper,
                    border: `1.5px solid ${brand.palette.ink}`,
                    padding: "4px 10px",
                    textTransform: "uppercase",
                  }}
                >
                  {pill}
                </span>
              ))}
            </div>
            <span
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 15,
                fontWeight: 800,
                color: "#F7F5EF",
                background: brand.palette.accent,
                border: `2px solid ${brand.palette.ink}`,
                padding: "4px 14px",
                textTransform: "uppercase",
              }}
            >
              PRINT
            </span>
          </div>

          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 18,
              fontWeight: 600,
              color: brand.palette.ink,
              minHeight: 52,
              lineHeight: 1.38,
            }}
          >
            {data.promptText.slice(0, typedLen)}
          </div>
        </div>

        <div
          style={{
            background: brand.palette.ink,
            border: `2px solid ${brand.palette.ink}`,
            padding: "16px 18px",
          }}
        >
          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 15,
              fontWeight: 700,
              color: brand.palette.accent,
              marginBottom: 12,
              textTransform: "uppercase",
            }}
          >
            DIR // {data.folderName}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {data.files.map((f, idx) => {
              const pop = spring({
                frame: Math.max(0, frame - (44 + idx * 7)),
                fps,
                config: { damping: 16, stiffness: 210 },
              });
              return (
                <div
                  key={f.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background: "#1C1C20",
                    border: "1.5px solid rgba(247,245,239,0.22)",
                    padding: "10px 14px",
                    opacity: pop,
                    transform: `translateY(${interpolate(pop, [0, 1], [10, 0])}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 12,
                        height: 12,
                        background: f.color,
                      }}
                    />
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 17,
                        fontWeight: 700,
                        color: "#F7F5EF",
                      }}
                    >
                      {f.name}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: brand.typography.mono,
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#9A968E",
                    }}
                  >
                    {f.tag}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </PrintCardShell>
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
      <PrintCardShell
        title={slide.widgetTitle ?? "Remotion · Code-rendered output"}
        specTag="30FPS // CODE"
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
              fontSize: 19,
              fontWeight: 800,
              color: brand.palette.ink,
            }}
          >
            $ {data.command}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 21,
              fontWeight: 900,
              color: brand.palette.accent,
            }}
          >
            FRAME {currentRenderedFrame} / {data.totalFrames}
          </span>
        </div>

        <div
          style={{
            width: "100%",
            height: 18,
            background: brand.palette.paper,
            border: `2px solid ${brand.palette.ink}`,
            overflow: "hidden",
            marginBottom: 20,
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

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {data.cards.map((card, i) => {
            const unlocked = progress >= (i + 0.5) / data.cards.length;
            return (
              <div
                key={card.label}
                style={{
                  aspectRatio: "4 / 5",
                  background: card.dark ? brand.palette.ink : brand.palette.paper,
                  border: `2px solid ${brand.palette.ink}`,
                  boxShadow: unlocked ? `4px 4px 0px ${brand.palette.accent}` : "none",
                  padding: 12,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: unlocked ? 1 : 0.4,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 13,
                    fontWeight: 800,
                    color: card.dark ? brand.palette.accent : brand.palette.muted,
                  }}
                >
                  [0{i + 1}]
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.display,
                    fontSize: 17,
                    fontWeight: 900,
                    letterSpacing: "-0.04em",
                    textTransform: "uppercase",
                    lineHeight: 0.98,
                    color: card.dark ? "#F7F5EF" : brand.palette.ink,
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
            borderTop: `2px solid ${brand.palette.ink}`,
            fontFamily: brand.typography.mono,
            fontSize: 16,
            fontWeight: 700,
            color: brand.palette.muted,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>OUT // {data.destination}</span>
          <span style={{ color: spotCyan, fontWeight: 900 }}>
            {progress >= 0.99 ? "[READY TO POST]" : "[RENDERING]"}
          </span>
        </div>
      </PrintCardShell>
    );
  }

  return null;
};
