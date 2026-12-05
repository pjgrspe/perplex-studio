import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame } from "@perplex/frames";
import { FONT, Grain } from "./shared";
import { blurIn, type FontSpec, GAP, inkUp, layoutStack, type StackPlaced } from "../studio/motion";

/**
 * VEYRA — fictional DTC skincare brand (energy dial: editorial).
 * Product: Daily Barrier Serum, 30 ml, $38 (5% niacinamide, ceramides, panthenol).
 * Use case: a 5-slide Instagram carousel. Slide 1 is a 5s video (3D turntable from
 * templates/threejs-studio/glass-bottle.html); slides 2-5 are stills from the same 3D set.
 */
export const V = {
  bone: "#DDDAD3", // matches the rendered backdrop at the top of the plates
  ink: "#1F2A22",
  muted: "#5E655C",
  accent: "#B4612F",
  line: "rgba(31,42,34,0.18)",
};
const SERIF: FontSpec = { family: FONT.serif, weight: 400 };
const MONO: FontSpec = { family: FONT.mono, weight: 500, letterSpacingEm: 0.08 };
const SANS: FontSpec = { family: FONT.sans, weight: 400 };
const M = 72; // outer margin
export const VEYRA_HERO_FRAMES = 150;

const abs = (p: StackPlaced, extra: React.CSSProperties = {}): React.CSSProperties => ({
  position: "absolute",
  top: p.top,
  fontSize: p.size,
  lineHeight: p.lineHeight,
  ...extra,
});

/** Shared slide chrome: wordmark top-left, page count top-right. */
const Chrome: React.FC<{ page: number }> = ({ page }) => (
  <>
    <div style={{ position: "absolute", left: M, top: M - 6, fontFamily: FONT.display, fontWeight: 600, fontSize: 30, letterSpacing: "0.3em", color: V.ink }}>VEYRA</div>
    <div style={{ position: "absolute", right: M, top: M - 2, fontFamily: FONT.mono, fontSize: 26, letterSpacing: "0.08em", color: V.muted }}>{page} / 5</div>
  </>
);

const Plate: React.FC<{ src: string; dx?: number; dy?: number; scale?: number }> = ({ src, dx = 0, dy = 0, scale = 1 }) => (
  <Img src={staticFile(`showcase/veyra/${src}`)} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1350, transform: `translate(${dx}px, ${dy}px) scale(${scale})`, transformOrigin: "50% 100%" }} />
);

// ─────────────────────────────────────────────────────────────── slide 1 (video)
//
// Shot plan (5s, loops in the feed): the bottle turns slowly in window light the whole time.
//   0-8f    clean plate, the light is the first thing you see
//   8-30    headline focuses in word by word (no translate), serif, two lines
//   34      product line inks in under it
//   60      swipe cue appears; everything then holds dead still so the loop reads calm

export const VeyraHero: React.FC = () => {
  const t = useCurrentFrame();
  const L = layoutStack(
    [
      { text: "For skin that's", font: SERIF, maxSize: 112, lineHeight: 1 },
      { text: "had enough.", font: SERIF, maxSize: 112, lineHeight: 1, gap: GAP.line },
      { text: "Daily Barrier Serum · 5% niacinamide + ceramides", font: SANS, maxSize: 30, lineHeight: 1.3, gap: GAP.label },
    ],
    { cy: 300, maxWidth: 1080 - 2 * M },
  );
  const words1 = ["For", "skin", "that's"];
  const words2 = ["had", "enough."];
  const word = (w: string, i: number) => {
    const s = blurIn(t, 8 + i * 4, 7, 10);
    return (
      <span key={w} style={{ display: "inline-block", marginRight: "0.24em", filter: s.filter, opacity: s.opacity }}>
        {w}
      </span>
    );
  };
  return (
    <AbsoluteFill style={{ background: V.bone }}>
      <OffthreadVideo src={staticFile("showcase/veyra/turntable.mp4")} muted style={{ position: "absolute", inset: 0, width: 1080, height: 1350 }} />
      <Chrome page={1} />
      <div style={{ ...abs(L[0]), left: 0, right: 0, textAlign: "center", fontFamily: FONT.serif, color: V.ink }}>{words1.map((w, i) => word(w, i))}</div>
      <div style={{ ...abs(L[1]), left: 0, right: 0, textAlign: "center", fontFamily: FONT.serif, fontStyle: "italic", color: V.ink }}>{words2.map((w, i) => word(w, 3 + i))}</div>
      <div style={{ ...abs(L[2]), left: 0, right: 0, textAlign: "center", fontFamily: FONT.sans, color: V.muted, opacity: inkUp(t, 34, 8) }}>Daily Barrier Serum · 5% niacinamide + ceramides</div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: M, textAlign: "center", fontFamily: FONT.mono, fontSize: 26, letterSpacing: "0.08em", color: V.ink, opacity: inkUp(t, 60, 8) }}>
        SWIPE TO SEE WHAT'S INSIDE →
      </div>
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────────────────────── slide 2: ingredients

const INGREDIENTS = [
  { pct: "5%", name: "Niacinamide", does: "Evens tone and refines the look of pores" },
  { pct: "1%", name: "Ceramide complex", does: "Rebuilds the moisture barrier overnight" },
  { pct: "2%", name: "Panthenol", does: "Calms redness and tightness" },
];

export const VeyraIngredients: React.FC = () => {
  // Split layout: the close-up owns the top, a solid panel carries the list. The seam is a
  // deliberate hard edge, not a fade through the product.
  const SPLIT = 700;
  const title = layoutStack([{ text: "What's inside", font: SERIF, maxSize: 84, lineHeight: 1 }], { cy: SPLIT + 92, maxWidth: 900 });
  const rowTop = SPLIT + 170;
  const rowH = 140;
  return (
    <AbsoluteFill style={{ background: V.bone }}>
      <Img src={staticFile("showcase/veyra/macro.jpg")} style={{ position: "absolute", left: 0, top: -230, width: 1080, height: 1350 }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: SPLIT, bottom: 0, background: "#F2EFE9" }} />
      <Chrome page={2} />
      <div style={{ ...abs(title[0]), left: M, fontFamily: FONT.serif, color: V.ink }}>What's inside</div>
      <div style={{ position: "absolute", right: M, top: title[0].inkTop + title[0].cap - 26, fontFamily: FONT.mono, fontSize: 26, letterSpacing: "0.08em", color: V.muted }}>FRAGRANCE-FREE · PH 5.5</div>
      {INGREDIENTS.map((ing, i) => (
        <div key={ing.name} style={{ position: "absolute", left: M, right: M, top: rowTop + i * rowH, height: rowH, borderTop: `1.5px solid ${V.line}`, display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ width: 130, fontFamily: FONT.serif, fontSize: 68, lineHeight: 1, color: V.accent }}>{ing.pct}</div>
          <div>
            <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 32, color: V.ink }}>{ing.name}</div>
            <div style={{ fontFamily: FONT.sans, fontSize: 28, color: V.muted, marginTop: 6 }}>{ing.does}</div>
          </div>
        </div>
      ))}
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────────────────────── slide 3: how to use

export const VeyraRitual: React.FC = () => {
  const steps = [
    ["01", "Two drops", "Into your palm or straight onto skin."],
    ["02", "Press, don't rub", "Pat into clean, damp skin."],
    ["03", "Morning and night", "Before moisturizer. SPF by day."],
  ];
  const title = layoutStack([{ text: "How to use", font: SERIF, maxSize: 96, lineHeight: 1 }], { cy: 200, maxWidth: 560 });
  return (
    <AbsoluteFill style={{ background: V.bone }}>
      <Plate src="drop.jpg" />
      <Chrome page={3} />
      <div style={{ ...abs(title[0]), left: M, fontFamily: FONT.serif, color: V.ink }}>How to use</div>
      {steps.map(([n, head, body], i) => (
        <div key={n} style={{ position: "absolute", left: M, width: 470, top: 330 + i * 230 }}>
          <div style={{ fontFamily: FONT.mono, fontSize: 24, letterSpacing: "0.08em", color: V.accent }}>{n}</div>
          <div style={{ fontFamily: FONT.serif, fontSize: 60, lineHeight: 1.05, color: V.ink, marginTop: 14 }}>{head}</div>
          <div style={{ fontFamily: FONT.sans, fontSize: 28, lineHeight: 1.4, color: V.muted, marginTop: 12 }}>{body}</div>
        </div>
      ))}
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────────────────────── slide 4: results

export const VeyraResults: React.FC = () => {
  const L = layoutStack(
    [
      { text: "92%", font: SERIF, maxSize: 260, lineHeight: 0.9 },
      { text: "said their skin felt", font: SERIF, maxSize: 60, lineHeight: 1.05, gap: GAP.label },
      { text: "calmer in 7 days.", font: SERIF, maxSize: 60, lineHeight: 1.05, gap: GAP.line },
    ],
    { cy: 500, maxWidth: 520 },
  );
  return (
    <AbsoluteFill style={{ background: V.bone }}>
      <Plate src="low.jpg" />
      <Chrome page={4} />
      <div style={{ ...abs(L[0]), left: M, fontFamily: FONT.serif, color: V.accent }}>92%</div>
      <div style={{ ...abs(L[1]), left: M, fontFamily: FONT.serif, color: V.ink }}>said their skin felt</div>
      <div style={{ ...abs(L[2]), left: M, fontFamily: FONT.serif, fontStyle: "italic", color: V.ink }}>calmer in 7 days.</div>
      <div style={{ position: "absolute", left: M, top: 760, width: 440, borderTop: `1.5px solid ${V.line}`, paddingTop: 28, fontFamily: FONT.sans, fontSize: 28, lineHeight: 1.45, color: V.muted }}>
        Dermatologist tested. Safe for sensitive skin.
      </div>
      <div style={{ position: "absolute", left: M, bottom: M, width: 520, fontFamily: FONT.sans, fontSize: 26, lineHeight: 1.4, color: V.muted }}>
        Consumer perception study, 54 participants, 14 days of twice-daily use.
      </div>
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────────────────────── slide 5: shop

export const VeyraShop: React.FC = () => {
  const L = layoutStack(
    [
      { text: "Daily Barrier Serum", font: SERIF, maxSize: 96, lineHeight: 1 },
      { text: "$38 · 30 ml", font: { family: FONT.sans, weight: 500 }, maxSize: 40, lineHeight: 1.2, gap: GAP.label },
    ],
    { cy: 250, maxWidth: 1080 - 2 * M },
  );
  return (
    <AbsoluteFill style={{ background: V.bone }}>
      <Plate src="shop.jpg" />
      <Chrome page={5} />
      <div style={{ ...abs(L[0]), left: 0, right: 0, textAlign: "center", fontFamily: FONT.serif, color: V.ink }}>Daily Barrier Serum</div>
      <div style={{ ...abs(L[1]), left: 0, right: 0, textAlign: "center", fontFamily: FONT.sans, fontWeight: 500, color: V.ink }}>$38 · 30 ml</div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: M + 54, display: "flex", justifyContent: "center" }}>
        <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 32, color: V.bone, background: V.ink, borderRadius: 999, padding: "24px 56px" }}>Shop the serum</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: M - 8, textAlign: "center", fontFamily: FONT.sans, fontSize: 24, color: V.muted }}>
        Free shipping over $50 · 30-day returns
      </div>
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};

