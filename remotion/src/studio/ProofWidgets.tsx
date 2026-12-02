import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { HandStamp } from "./EditorialChrome";
import type { BrandTokens, SlideData } from "./types";

const CardShell: React.FC<{
  title: string;
  brand: BrandTokens;
  children: React.ReactNode;
  dark?: boolean;
}> = ({ title, brand, children, dark = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 18, stiffness: 140 },
  });

  return (
    <div
      style={{
        width: "100%",
        background: dark ? brand.palette.darkSurface : brand.palette.surface,
        border: `1.5px solid ${dark ? brand.palette.darkBorder : brand.palette.border}`,
        borderRadius: 24,
        padding: "28px 32px",
        boxShadow: dark
          ? "0 24px 64px rgba(0,0,0,0.38)"
          : "0 20px 52px rgba(17,17,19,0.09)",
        transform: `translateY(${interpolate(enter, [0, 1], [22, 0])}px)`,
        opacity: enter,
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 22,
          paddingBottom: 14,
          borderBottom: `1px solid ${dark ? brand.palette.darkBorder : brand.palette.border}`,
        }}
      >
        <div
          style={{
            width: 11,
            height: 11,
            borderRadius: "50%",
            background: brand.palette.accent,
          }}
        />
        <span
          style={{
            fontFamily: brand.typography.mono,
            fontSize: 19,
            fontWeight: 600,
            color: dark ? "#D5D2CA" : brand.palette.muted,
            letterSpacing: "0.02em",
          }}
        >
          {title}
        </span>
      </div>
      {children}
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
      <CardShell title={slide.widgetTitle ?? "Outliers · last 4 weeks"} brand={brand}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 135px 168px",
            fontFamily: brand.typography.mono,
            fontSize: 16,
            fontWeight: 700,
            color: brand.palette.muted,
            letterSpacing: "0.08em",
            paddingBottom: 12,
            borderBottom: `1px solid ${brand.palette.border}`,
          }}
        >
          <span>ANGLE</span>
          <span style={{ textAlign: "right" }}>FORMAT</span>
          <span style={{ textAlign: "right" }}>SIGNAL</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 16 }}>
          {slide.outliers.map((row, idx) => {
            const rowSpring = spring({
              frame: Math.max(0, frame - (14 + idx * 10)),
              fps,
              config: { damping: 18, stiffness: 170 },
            });
            return (
              <div
                key={row.post}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 135px 168px",
                  alignItems: "center",
                  padding: "20px 18px",
                  borderRadius: 14,
                  background: row.highlight ? "rgba(255, 77, 28, 0.08)" : "#FFFFFF",
                  border: row.highlight
                    ? `1.5px solid ${brand.palette.accent}`
                    : `1px solid ${brand.palette.border}`,
                  opacity: rowSpring,
                  transform: `translateY(${interpolate(rowSpring, [0, 1], [14, 0])}px)`,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.sans,
                    fontSize: 22,
                    fontWeight: row.highlight ? 700 : 600,
                    color: brand.palette.ink,
                    paddingRight: 14,
                  }}
                >
                  {row.post}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 18,
                    color: brand.palette.muted,
                    textAlign: "right",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.metric}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 20,
                    fontWeight: 800,
                    color: row.highlight ? brand.palette.accent : brand.palette.ink,
                    textAlign: "right",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.multiplier}
                </span>
              </div>
            );
          })}
        </div>
      </CardShell>
    );
  }

  if (slide.widgetType === "brand-spec") {
    const swatches = [
      { hex: brand.palette.paper, label: "Paper", darkText: true },
      { hex: brand.palette.ink, label: "Ink", darkText: false },
      { hex: brand.palette.accent, label: "Vermilion", darkText: false },
    ];
    const rules = slide.brandRules ?? [
      "One accent word, never mixed",
      "Light grain on every frame",
      "Wordmark top center",
    ];

    return (
      <CardShell title={slide.widgetTitle ?? "brand.tokens.json"} brand={brand}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 16,
              padding: 20,
              border: `1px solid ${brand.palette.border}`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 15,
                fontWeight: 700,
                color: brand.palette.muted,
                letterSpacing: "0.08em",
                marginBottom: 12,
              }}
            >
              TYPOGRAPHY
            </div>
            <div
              style={{
                fontFamily: brand.typography.display,
                fontSize: 38,
                fontWeight: 700,
                color: brand.palette.ink,
                lineHeight: 1.05,
                marginBottom: 10,
              }}
            >
              Editorial Serif
            </div>
            <div
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 22,
                fontWeight: 600,
                color: brand.palette.muted,
                marginBottom: 8,
              }}
            >
              Clean Geometric Sans
            </div>
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 18,
                color: brand.palette.accent,
              }}
            >
              JetBrains / Cascadia Mono
            </div>
          </div>

          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 16,
              padding: 20,
              border: `1px solid ${brand.palette.border}`,
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 15,
                fontWeight: 700,
                color: brand.palette.muted,
                letterSpacing: "0.08em",
                marginBottom: 12,
              }}
            >
              LOCKED PALETTE
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {swatches.map((sw, idx) => {
                const s = spring({
                  frame: Math.max(0, frame - (12 + idx * 8)),
                  fps,
                  config: { damping: 16, stiffness: 160 },
                });
                return (
                  <div
                    key={sw.hex}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      borderRadius: 11,
                      background: sw.hex,
                      border: sw.darkText ? `1px solid ${brand.palette.border}` : "none",
                      opacity: s,
                      transform: `translateX(${interpolate(s, [0, 1], [12, 0])}px)`,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: brand.typography.sans,
                        fontSize: 18,
                        fontWeight: 700,
                        color: sw.darkText ? brand.palette.ink : "#FFFFFF",
                      }}
                    >
                      {sw.label}
                    </span>
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 17,
                        fontWeight: 600,
                        color: sw.darkText ? brand.palette.muted : "rgba(255,255,255,0.85)",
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
            background: "#FFFFFF",
            borderRadius: 16,
            padding: "16px 20px",
            border: `1px solid ${brand.palette.border}`,
          }}
        >
          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 15,
              fontWeight: 700,
              color: brand.palette.muted,
              letterSpacing: "0.08em",
              marginBottom: 10,
            }}
          >
            HARD RULES
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {rules.map((rule) => (
              <span
                key={rule}
                style={{
                  fontFamily: brand.typography.sans,
                  fontSize: 19,
                  fontWeight: 600,
                  color: brand.palette.ink,
                  background: brand.palette.paper,
                  padding: "8px 14px",
                  borderRadius: 10,
                }}
              >
                {rule}
              </span>
            ))}
          </div>
        </div>
      </CardShell>
    );
  }

  if (slide.widgetType === "copy-linter" && slide.copyLinter) {
    const data = slide.copyLinter;
    const typedChars = Math.floor(
      interpolate(frame, [10, 62], [0, data.hookLine.length], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    );
    const visibleHook = data.hookLine.slice(0, typedChars);

    return (
      <CardShell title={slide.widgetTitle ?? data.filename} brand={brand}>
        <div
          style={{
            background: "#FFFFFF",
            borderRadius: 18,
            padding: "26px 28px",
            border: `1px solid ${brand.palette.border}`,
            position: "relative",
          }}
        >
          <div
            style={{
              display: "inline-block",
              fontFamily: brand.typography.sans,
              fontSize: 27,
              fontWeight: 700,
              color: brand.palette.ink,
              borderBottom: `4px solid ${brand.palette.accent}`,
              paddingBottom: 4,
              minHeight: 42,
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
              fontSize: 17,
              fontWeight: 700,
              color: brand.palette.accent,
            }}
          >
            ^ {data.hookAnnotation}
          </div>

          <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 10 }}>
            {data.lines.map((line, i) => (
              <div
                key={line}
                style={{
                  fontFamily: brand.typography.sans,
                  fontSize: 22,
                  color: brand.palette.muted,
                  lineHeight: 1.4,
                  opacity: interpolate(frame, [36 + i * 10, 48 + i * 10], [0, 1], {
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
              borderTop: `1px dashed ${brand.palette.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 18,
                fontWeight: 700,
                color: "#059669",
                background: "rgba(5, 150, 105, 0.1)",
                padding: "8px 14px",
                borderRadius: 10,
              }}
            >
              {data.statusBadge}
            </div>
            <HandStamp
              text={data.stampText}
              color={brand.palette.accent}
              fontFamily={brand.typography.mono}
              rotate={-6}
              delay={52}
            />
          </div>
        </div>
      </CardShell>
    );
  }

  if (slide.widgetType === "asset-finder" && slide.assetFinder) {
    const data = slide.assetFinder;
    const typedLen = Math.floor(
      interpolate(frame, [8, 56], [0, data.promptText.length], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    );

    return (
      <CardShell title={slide.widgetTitle ?? "Visual Director · 04_assets"} brand={brand}>
        <div
          style={{
            background: "#FFFFFF",
            borderRadius: 16,
            padding: "18px 22px",
            border: `1px solid ${brand.palette.border}`,
            marginBottom: 18,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ display: "flex", gap: 8 }}>
              {data.pills.map((pill) => (
                <span
                  key={pill}
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 16,
                    fontWeight: 700,
                    color: brand.palette.ink,
                    background: brand.palette.paper,
                    padding: "5px 12px",
                    borderRadius: 999,
                  }}
                >
                  {pill}
                </span>
              ))}
            </div>
            <span
              style={{
                fontFamily: brand.typography.sans,
                fontSize: 16,
                fontWeight: 700,
                color: "#FFFFFF",
                background: brand.palette.accent,
                padding: "6px 16px",
                borderRadius: 999,
              }}
            >
              Generate
            </span>
          </div>

          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 19,
              color: brand.palette.ink,
              minHeight: 54,
              lineHeight: 1.4,
            }}
          >
            {data.promptText.slice(0, typedLen)}
          </div>
        </div>

        <div
          style={{
            background: brand.palette.ink,
            borderRadius: 16,
            padding: "16px 20px",
          }}
        >
          <div
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 16,
              color: "#A5A29B",
              marginBottom: 12,
            }}
          >
            /{data.folderName}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {data.files.map((f, idx) => {
              const pop = spring({
                frame: Math.max(0, frame - (48 + idx * 7)),
                fps,
                config: { damping: 16, stiffness: 180 },
              });
              return (
                <div
                  key={f.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background: brand.palette.darkSurface,
                    border: `1px solid ${brand.palette.darkBorder}`,
                    borderRadius: 10,
                    padding: "11px 14px",
                    opacity: pop,
                    transform: `translateY(${interpolate(pop, [0, 1], [10, 0])}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: 4,
                        background: f.color,
                      }}
                    />
                    <span
                      style={{
                        fontFamily: brand.typography.mono,
                        fontSize: 18,
                        color: "#F5F2EC",
                      }}
                    >
                      {f.name}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: brand.typography.mono,
                      fontSize: 14,
                      color: "#8E8B84",
                    }}
                  >
                    {f.tag}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </CardShell>
    );
  }

  if (slide.widgetType === "render-progress" && slide.renderProgress) {
    const data = slide.renderProgress;
    const progress = interpolate(frame, [10, 118], [0.06, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const currentRenderedFrame = Math.max(1, Math.round(progress * data.totalFrames));

    return (
      <CardShell title={slide.widgetTitle ?? "Remotion · Rendering"} brand={brand}>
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
              fontSize: 20,
              fontWeight: 700,
              color: brand.palette.ink,
            }}
          >
            {data.command}
          </span>
          <span
            style={{
              fontFamily: brand.typography.mono,
              fontSize: 22,
              fontWeight: 800,
              color: brand.palette.accent,
            }}
          >
            frame {currentRenderedFrame} / {data.totalFrames}
          </span>
        </div>

        <div
          style={{
            width: "100%",
            height: 14,
            borderRadius: 999,
            background: brand.palette.paper,
            overflow: "hidden",
            marginBottom: 22,
          }}
        >
          <div
            style={{
              width: `${progress * 100}%`,
              height: "100%",
              background: brand.palette.accent,
              borderRadius: 999,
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
                  borderRadius: 12,
                  background: card.dark ? brand.palette.ink : brand.palette.paper,
                  border: unlocked
                    ? `2px solid ${brand.palette.accent}`
                    : `1.5px solid ${brand.palette.border}`,
                  padding: 12,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: unlocked ? 1 : 0.45,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 12,
                    color: card.dark ? "#9E9B94" : brand.palette.muted,
                  }}
                >
                  0{i + 1}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.display,
                    fontSize: 19,
                    fontWeight: 700,
                    lineHeight: 1.1,
                    color: card.dark ? "#F5F2EC" : brand.palette.ink,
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
            fontFamily: brand.typography.mono,
            fontSize: 17,
            color: brand.palette.muted,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>Output: {data.destination}</span>
          <span style={{ color: "#059669", fontWeight: 700 }}>
            {progress >= 0.99 ? "READY TO POST" : "RENDERING 30FPS"}
          </span>
        </div>
      </CardShell>
    );
  }

  if (slide.widgetType === "skill-tree" && slide.skillTree) {
    const data = slide.skillTree;
    return (
      <CardShell title={slide.widgetTitle ?? data.rootPath} brand={brand} dark>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {data.entries.map((entry, idx) => {
            const pop = spring({
              frame: Math.max(0, frame - (10 + idx * 6)),
              fps,
              config: { damping: 16, stiffness: 180 },
            });
            return (
              <div
                key={entry.name}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "rgba(255,255,255,0.04)",
                  opacity: pop,
                }}
              >
                <span
                  style={{
                    fontFamily: brand.typography.mono,
                    fontSize: 19,
                    color: "#F5F2EC",
                  }}
                >
                  {entry.name}
                </span>
                <span
                  style={{
                    fontFamily: brand.typography.sans,
                    fontSize: 18,
                    color: brand.palette.accent,
                    fontWeight: 600,
                  }}
                >
                  {entry.role}
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
          {data.agents.map((agent) => (
            <span
              key={agent}
              style={{
                fontFamily: brand.typography.mono,
                fontSize: 16,
                fontWeight: 700,
                color: "#F5F2EC",
                background: brand.palette.accent,
                padding: "6px 14px",
                borderRadius: 999,
              }}
            >
              {agent}
            </span>
          ))}
        </div>
      </CardShell>
    );
  }

  return null;
};
