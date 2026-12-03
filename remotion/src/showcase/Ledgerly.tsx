import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { FONT, progress, WordRise } from "./shared";

/**
 * LEDGERLY — fictional bookkeeping SaaS (energy dial: commercial).
 * The "screen recording" is not a recording: the whole product UI is React, so numbers count,
 * charts draw and rows categorize themselves on cue.
 */
const L = {
  bg: "#F5F6FA",
  card: "#FFFFFF",
  ink: "#0B1020",
  sub: "#5B6275",
  line: "#E4E7EF",
  indigo: "#4F46E5",
  indigoSoft: "#E9E8FD",
  mint: "#12B886",
  mintSoft: "#DDF6EE",
  amber: "#F59F00",
};

const SERIES = [42, 48, 45, 53, 58, 55, 63, 70, 66, 74, 81, 79, 88, 94, 91, 102];

const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");

const Mark: React.FC<{ size: number; color?: string; bar?: string }> = ({ size, color = L.indigo, bar = "#fff" }) => (
  <svg width={size} height={size} viewBox="0 0 40 40">
    <rect width="40" height="40" rx="11" fill={color} />
    <rect x="10" y="22" width="5" height="9" rx="1.5" fill={bar} />
    <rect x="17.5" y="16" width="5" height="15" rx="1.5" fill={bar} />
    <rect x="25" y="9" width="5" height="22" rx="1.5" fill={bar} opacity="0.7" />
  </svg>
);

const Chart: React.FC<{ w: number; h: number; p: number }> = ({ w, h, p }) => {
  const max = 110;
  const pts = SERIES.map((v, i) => [(i / (SERIES.length - 1)) * w, h - (v / max) * h] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L ${w} ${h} L 0 ${h} Z`;
  const clipW = w * p;
  const last = pts[Math.min(pts.length - 1, Math.floor(p * (pts.length - 1)))];
  return (
    <svg width={w} height={h + 4} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="lg-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={L.indigo} stopOpacity="0.28" />
          <stop offset="1" stopColor={L.indigo} stopOpacity="0" />
        </linearGradient>
        <clipPath id="lg-clip">
          <rect x={0} y={-10} width={clipW} height={h + 20} />
        </clipPath>
      </defs>
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1={0} x2={w} y1={h * g} y2={h * g} stroke={L.line} strokeWidth={1.5} strokeDasharray="4 6" />
      ))}
      <g clipPath="url(#lg-clip)">
        <path d={area} fill="url(#lg-area)" />
        <path d={line} fill="none" stroke={L.indigo} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      </g>
      {p > 0.05 ? <circle cx={last[0]} cy={last[1]} r={8} fill={L.card} stroke={L.indigo} strokeWidth={4} /> : null}
    </svg>
  );
};

const TX = [
  { who: "Northwind Coffee", amt: -18.4, cat: "Meals", c: L.amber },
  { who: "Stripe payout", amt: 12480, cat: "Revenue", c: L.mint },
  { who: "Figtree Cloud", amt: -1290, cat: "Software", c: L.indigo },
  { who: "Kestrel Insurance", amt: -640, cat: "Insurance", c: L.sub },
  { who: "Client — Atlas Co.", amt: 8200, cat: "Revenue", c: L.mint },
  { who: "Courier Labs", amt: -96, cat: "Shipping", c: L.amber },
  { who: "Harbor Rent", amt: -4200, cat: "Rent", c: L.sub },
  { who: "Client — Lumen", amt: 5650, cat: "Revenue", c: L.mint },
];

/** The product UI. `f` is the local frame used to drive every micro-animation. */
const Dashboard: React.FC<{ f: number }> = ({ f }) => {
  const kpiP = progress(f, 6, 40);
  const chartP = progress(f, 14, 60);
  return (
    <div style={{ width: 1600, height: 900, background: L.bg, borderRadius: 28, overflow: "hidden", display: "flex", fontFamily: FONT.sans, color: L.ink, boxShadow: "0 60px 120px rgba(11,16,32,0.28), 0 0 0 1px rgba(11,16,32,0.06)" }}>
      {/* sidebar */}
      <div style={{ width: 260, background: L.card, borderRight: `1.5px solid ${L.line}`, padding: "32px 24px", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 30 }}>
          <Mark size={36} />
          <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 26, letterSpacing: "-0.02em" }}>Ledgerly</span>
        </div>
        {["Overview", "Transactions", "Invoices", "Payroll", "Reports", "Taxes"].map((n, i) => (
          <div key={n} style={{ padding: "12px 14px", borderRadius: 10, fontSize: 19, fontWeight: i === 0 ? 600 : 500, background: i === 0 ? L.indigoSoft : "transparent", color: i === 0 ? L.indigo : L.sub }}>
            {n}
          </div>
        ))}
      </div>
      {/* main */}
      <div style={{ flex: 1, padding: 36, display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 16, color: L.sub, fontWeight: 500 }}>March close</div>
            <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 36, letterSpacing: "-0.02em" }}>Good morning, Ana</div>
          </div>
          <div style={{ padding: "12px 20px", borderRadius: 12, background: L.indigo, color: "#fff", fontWeight: 600, fontSize: 18 }}>Close month</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
          {[
            { k: "Revenue", v: money(284190 * kpiP), d: "+18.2%", c: L.mint },
            { k: "Monthly burn", v: money(41230 * kpiP), d: "−6.4%", c: L.mint },
            { k: "Runway", v: `${(18.4 * kpiP).toFixed(1)} mo`, d: "+2.1 mo", c: L.mint },
          ].map((m) => (
            <div key={m.k} style={{ background: L.card, borderRadius: 18, padding: 24, border: `1.5px solid ${L.line}` }}>
              <div style={{ fontSize: 17, color: L.sub, fontWeight: 500 }}>{m.k}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginTop: 8 }}>
                <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 44, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{m.v}</span>
                <span style={{ fontSize: 16, fontWeight: 600, color: m.c, background: L.mintSoft, padding: "4px 10px", borderRadius: 999 }}>{m.d}</span>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1.45fr 1fr", gap: 20, flex: 1 }}>
          <div style={{ background: L.card, borderRadius: 18, padding: 26, border: `1.5px solid ${L.line}` }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 600, fontSize: 20 }}>Cash balance</span>
              <span style={{ fontSize: 16, color: L.sub }}>Last 16 weeks</span>
            </div>
            <div style={{ marginTop: 26 }}>
              <Chart w={680} h={440} p={chartP} />
            </div>
          </div>
          <div style={{ background: L.card, borderRadius: 18, padding: 22, border: `1.5px solid ${L.line}`, display: "flex", flexDirection: "column" }}>
            <div style={{ fontWeight: 600, fontSize: 20, marginBottom: 10 }}>Inbox — auto-categorized</div>
            {TX.map((t, i) => {
              const inP = progress(f, 20 + i * 7, 16);
              const tagP = progress(f, 40 + i * 7, 10);
              return (
                <div key={t.who} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 0", borderTop: i ? `1.5px solid ${L.line}` : "none", opacity: inP, transform: `translateX(${(1 - inP) * 30}px)` }}>
                  <div style={{ flex: 1, fontSize: 17, fontWeight: 500 }}>{t.who}</div>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 600,
                      color: t.c,
                      border: `1.5px solid ${t.c}`,
                      padding: "3px 10px",
                      borderRadius: 999,
                      opacity: tagP,
                      transform: `scale(${0.8 + 0.2 * tagP})`,
                    }}
                  >
                    {t.cat}
                  </div>
                  <div style={{ width: 110, textAlign: "right", fontSize: 17, fontWeight: 600, fontVariantNumeric: "tabular-nums", color: t.amt > 0 ? L.mint : L.ink }}>
                    {t.amt > 0 ? "+" : "−"}
                    {money(Math.abs(t.amt))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const sweep = progress(frame, 30, 18);
  return (
    <AbsoluteFill style={{ background: L.bg, justifyContent: "center", paddingLeft: 160 }}>
      <WordRise text="Your books," start={2} stagger={5} style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 150, letterSpacing: "-0.045em", color: L.ink, lineHeight: 1 }} />
      <div style={{ position: "relative", display: "inline-block", alignSelf: "flex-start" }}>
        <div style={{ position: "absolute", left: -10, right: -10, top: 30, bottom: 8, background: L.indigo, transform: `scaleX(${sweep})`, transformOrigin: "left", borderRadius: 14 }} />
        <WordRise
          text="closed by Friday."
          start={12}
          stagger={5}
          style={{ position: "relative", fontFamily: FONT.display, fontWeight: 700, fontSize: 150, letterSpacing: "-0.045em", color: sweep > 0.5 ? "#fff" : L.ink, lineHeight: 1.1 }}
        />
      </div>
    </AbsoluteFill>
  );
};

const Product: React.FC = () => {
  const f = useCurrentFrame(); // 0..135
  const tilt = interpolate(progress(f, 0, 50), [0, 1], [22, 0]);
  const scale = interpolate(f, [0, 135], [0.94, 1.02]);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 30%, #FFFFFF 0%, ${L.bg} 60%, #E7E9F2 100%)`, perspective: 2200 }}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ transform: `rotateX(${tilt}deg) scale(${scale}) translateY(${tilt * 6}px)`, transformOrigin: "50% 100%" }}>
          <Dashboard f={f} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Toast: React.FC = () => {
  const f = useCurrentFrame(); // 0..45
  const inP = progress(f, 0, 14);
  const count = Math.round(1284 * progress(f, 2, 26));
  return (
    <AbsoluteFill style={{ background: L.indigo, justifyContent: "center", alignItems: "center" }}>
      <div style={{ transform: `translateY(${(1 - inP) * 60}px) scale(${0.92 + 0.08 * inP})`, opacity: inP, background: L.card, borderRadius: 28, padding: "40px 56px", display: "flex", alignItems: "center", gap: 32, boxShadow: "0 40px 90px rgba(11,16,32,0.35)" }}>
        <div style={{ width: 92, height: 92, borderRadius: 46, background: L.mintSoft, display: "grid", placeItems: "center" }}>
          <svg width="48" height="48" viewBox="0 0 24 24">
            <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke={L.mint} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="24" strokeDashoffset={24 * (1 - progress(f, 8, 14))} />
          </svg>
        </div>
        <div>
          <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 64, letterSpacing: "-0.03em", color: L.ink, fontVariantNumeric: "tabular-nums" }}>
            {count.toLocaleString("en-US")} reconciled
          </div>
          <div style={{ fontFamily: FONT.sans, fontSize: 28, color: L.sub, marginTop: 6 }}>March is ready to close. 0 items need you.</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: L.ink, justifyContent: "center", alignItems: "center", color: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 26, opacity: progress(f, 0, 12), transform: `scale(${0.94 + 0.06 * progress(f, 0, 20)})` }}>
        <Mark size={110} />
        <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 130, letterSpacing: "-0.045em" }}>Ledgerly</span>
      </div>
      <div style={{ fontFamily: FONT.sans, fontSize: 40, marginTop: 34, color: "#B8BDD0", opacity: progress(f, 8, 14) }}>Close the month in an afternoon.</div>
      <div style={{ marginTop: 48, padding: "20px 40px", borderRadius: 16, background: L.indigo, fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, opacity: progress(f, 14, 14) }}>
        Start free — no card needed
      </div>
    </AbsoluteFill>
  );
};

export const LedgerlyTrailer: React.FC = () => (
  <AbsoluteFill>
    <Sequence durationInFrames={75}>
      <Hook />
    </Sequence>
    <Sequence from={75} durationInFrames={135}>
      <Product />
    </Sequence>
    <Sequence from={210} durationInFrames={45}>
      <Toast />
    </Sequence>
    <Sequence from={255} durationInFrames={45}>
      <End />
    </Sequence>
    <Audio src={staticFile("showcase/ledgerly/soundtrack.wav")} />
  </AbsoluteFill>
);

/** 4:5 paid-social ad using the same live UI. */
export const LedgerlyAd: React.FC = () => (
  <AbsoluteFill style={{ background: L.indigo, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 72, top: 80, right: 72, color: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Mark size={44} color="#fff" bar={L.indigo} />
        <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 34, letterSpacing: "-0.02em" }}>Ledgerly</span>
      </div>
      <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 112, letterSpacing: "-0.045em", lineHeight: 0.95, marginTop: 56 }}>
        Close the month in an <span style={{ color: "#C7C4FF" }}>afternoon.</span>
      </div>
    </div>
    <div style={{ position: "absolute", left: 72, top: 600, transform: "scale(0.78)", transformOrigin: "0 0" }}>
      <Dashboard f={200} />
    </div>
  </AbsoluteFill>
);
