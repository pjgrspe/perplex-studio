import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "@perplex/frames";
import { easeInOut, easeOut, FONT, Grain, progress } from "./shared";

/**
 * LEDGERLY — fictional bookkeeping app (energy dial: commercial).
 * One idea per shot: a counter of transactions to review drops from 1,284 to 0 while the app
 * matches them, then the month closes. The app is a real, readable product screen (React, not
 * a screen recording): paper-white, near-black ink, one marker-yellow accent.
 *
 *   0-75    hook: "1,284 transactions to review." counts up on paper
 *   75-255  product: the app matches rows on the beat, the counter falls to 0 at frame 210
 *   255-300 end: wordmark + line
 */
const L = {
  paper: "#F4F3EE",
  card: "#FFFFFF",
  ink: "#121211",
  ink2: "#5C5B55",
  muted: "#8E8D86",
  line: "#E7E5DE",
  marker: "#F2DC4B",
  ok: "#1E8E4E",
  okBg: "#E3F4EA",
};

const money = (n: number) => {
  const s = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `(${s})` : s;
};

const Wordmark: React.FC<{ size: number; color?: string }> = ({ size, color = L.ink }) => (
  <div style={{ fontFamily: FONT.serif, fontSize: size, lineHeight: 1, letterSpacing: "-0.02em", color, whiteSpace: "nowrap" }}>
    Ledger<span style={{ fontStyle: "italic" }}>ly</span>
  </div>
);

/** Highlighter swipe behind inline text, drawn left to right. */
const Marker: React.FC<{ p: number; children: React.ReactNode }> = ({ p, children }) => (
  <span style={{ position: "relative", display: "inline-block" }}>
    <span
      style={{
        position: "absolute",
        left: "-0.06em",
        right: "-0.08em",
        top: "0.52em",
        bottom: "0.02em",
        background: L.marker,
        transform: `scaleX(${p}) skewX(-8deg)`,
        transformOrigin: "left",
        borderRadius: 4,
      }}
    />
    <span style={{ position: "relative" }}>{children}</span>
  </span>
);

const ROWS = [
  { who: "Stripe payout", what: "Matched to deposit 03/24", cat: "Revenue", amt: 12480 },
  { who: "Figtree Cloud", what: "Hosting · recurring", cat: "Software", amt: -1290 },
  { who: "Atlas Co.", what: "Matched to invoice #118", cat: "Revenue", amt: 8200 },
  { who: "Kestrel Insurance", what: "Annual policy, split monthly", cat: "Insurance", amt: -640 },
  { who: "Harbor Rent", what: "Matched to lease", cat: "Rent", amt: -4200 },
  { who: "Northwind Coffee", what: "Receipt attached", cat: "Meals", amt: -18.4 },
  { who: "Lumen Studio", what: "Matched to invoice #121", cat: "Revenue", amt: 5650 },
  { who: "Courier Labs", what: "Shipping · recurring", cat: "Shipping", amt: -96 },
  { who: "Gusto payroll", what: "Matched to payroll run", cat: "Payroll", amt: -18420 },
  { who: "AWS", what: "Hosting · recurring", cat: "Software", amt: -2311.08 },
  { who: "Pine & Co.", what: "Matched to invoice #122", cat: "Revenue", amt: 3900 },
  { who: "Delta Air", what: "Receipt attached", cat: "Travel", amt: -486.2 },
  { who: "Notion", what: "Software · recurring", cat: "Software", amt: -96 },
  { who: "Ferro Supply", what: "Matched to bill #88", cat: "Materials", amt: -1204.5 },
  { who: "Stripe payout", what: "Matched to deposit 03/29", cat: "Revenue", amt: 9310 },
  { who: "Verizon", what: "Phone · recurring", cat: "Utilities", amt: -142 },
];

/** Local product frame at which row i is matched: on the 8-frame click grid first, then faster. */
const matchAt = (i: number) => (i < 8 ? 20 + i * 8 : 84 + (i - 8) * 6);

const CheckPill: React.FC<{ p: number; label?: string }> = ({ p, label = "Matched" }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 8,
      padding: "6px 14px 6px 10px",
      borderRadius: 999,
      background: L.okBg,
      color: L.ok,
      fontFamily: FONT.sans,
      fontWeight: 600,
      fontSize: 20,
      opacity: p,
      transform: `scale(${0.8 + 0.2 * p})`,
    }}
  >
    <svg width="18" height="18" viewBox="0 0 18 18">
      <path d="M4 9.5l3.2 3L14 5.5" fill="none" stroke={L.ok} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="16" strokeDashoffset={16 * (1 - p)} />
    </svg>
    {label}
  </div>
);

const RowView: React.FC<{ row: (typeof ROWS)[number]; p: number }> = ({ row, p }) => (
  <div style={{ display: "flex", alignItems: "center", height: 84, borderBottom: `1px solid ${L.line}`, padding: "0 8px", gap: 24 }}>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 26, color: L.ink }}>{row.who}</div>
      <div style={{ fontFamily: FONT.sans, fontSize: 19, color: L.muted, marginTop: 2, opacity: 0.4 + 0.6 * p }}>{p > 0.05 ? row.what : "Needs review"}</div>
    </div>
    <div style={{ fontFamily: FONT.sans, fontSize: 19, color: L.ink2, width: 130 }}>{row.cat}</div>
    <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 26, color: row.amt < 0 ? L.ink2 : L.ink, width: 170, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
      {money(row.amt)}
    </div>
    <div style={{ width: 150, display: "flex", justifyContent: "flex-end" }}>
      {p > 0 ? <CheckPill p={p} /> : <div style={{ width: 22, height: 22, borderRadius: 11, border: `2px solid ${L.line}` }} />}
    </div>
  </div>
);

/** The app window: big counter on the left, transactions on the right. `f` is the product-local frame. */
const AppWindow: React.FC<{ f: number; closeAt: number }> = ({ f, closeAt }) => {
  const countP = interpolate(f, [16, closeAt - 75], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
  const remaining = Math.round(1284 * (1 - countP));
  const closed = f >= closeAt - 75;
  const closeP = progress(f, closeAt - 75, 14);
  const matched = ROWS.filter((_, i) => f >= matchAt(i)).length;
  const scroll = interpolate(Math.max(0, matched - 6), [0, ROWS.length], [0, ROWS.length * 84], { extrapolateRight: "clamp" });
  const smoothScroll = scroll - Math.max(0, Math.min(84, (matchAt(Math.max(0, matched - 1)) + 8 - f) * 10));

  return (
    <div
      style={{
        width: 1640,
        height: 860,
        background: L.card,
        borderRadius: 24,
        boxShadow: "0 1px 0 rgba(0,0,0,0.04), 0 30px 80px rgba(20,20,10,0.16)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ height: 84, display: "flex", alignItems: "center", padding: "0 40px", borderBottom: `1px solid ${L.line}`, gap: 32 }}>
        <Wordmark size={40} />
        <div style={{ display: "flex", gap: 28, fontFamily: FONT.sans, fontSize: 20, color: L.muted }}>
          <span style={{ color: L.ink, fontWeight: 600 }}>Review</span>
          <span>Reports</span>
          <span>Invoices</span>
        </div>
        <div style={{ marginLeft: "auto", fontFamily: FONT.sans, fontSize: 20, color: L.ink2, padding: "8px 16px", border: `1px solid ${L.line}`, borderRadius: 10 }}>March 2027 ▾</div>
      </div>
      <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
        <div style={{ width: 600, padding: "64px 56px", borderRight: `1px solid ${L.line}`, display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: FONT.sans, fontSize: 22, color: L.muted }}>{closed ? "Month status" : "To review"}</div>
          <div style={{ position: "relative", height: 230, marginTop: 8 }}>
            <div
              style={{
                position: "absolute",
                fontFamily: FONT.display,
                fontWeight: 600,
                fontSize: 176,
                lineHeight: 1,
                letterSpacing: "-0.04em",
                color: L.ink,
                fontVariantNumeric: "tabular-nums",
                opacity: 1 - closeP,
                transform: `translateY(${-closeP * 40}px)`,
              }}
            >
              {remaining.toLocaleString("en-US")}
            </div>
            <div
              style={{
                position: "absolute",
                top: 40,
                fontFamily: FONT.display,
                fontWeight: 600,
                fontSize: 120,
                lineHeight: 1.05,
                letterSpacing: "-0.035em",
                color: L.ink,
                opacity: closeP,
                transform: `translateY(${(1 - closeP) * 40}px)`,
              }}
            >
              March
              <br />
              <Marker p={progress(f, closeAt - 70, 12)}>closed.</Marker>
            </div>
          </div>
          <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 18, fontFamily: FONT.sans, fontSize: 22 }}>
            {[
              ["Matched automatically", closed ? "1,284" : (1284 - remaining).toLocaleString("en-US")],
              ["Needs your eyes", closed ? "0" : String(Math.min(9, remaining))],
              ["Time this month", closed ? "3.5 h" : `${(0.4 + countP * 3.1).toFixed(1)} h`],
            ].map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", color: L.ink2, borderTop: `1px solid ${L.line}`, paddingTop: 16 }}>
                <span>{k}</span>
                <span style={{ color: L.ink, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ flex: 1, padding: "28px 40px 0", overflow: "hidden", position: "relative", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontFamily: FONT.sans, fontSize: 17, color: L.muted, padding: "0 8px 12px", gap: 24, borderBottom: `1px solid ${L.line}` }}>
            <span style={{ flex: 1 }}>Transaction</span>
            <span style={{ width: 130 }}>Category</span>
            <span style={{ width: 170, textAlign: "right" }}>Amount</span>
            <span style={{ width: 150, textAlign: "right" }}>Status</span>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
            <div style={{ transform: `translateY(${-Math.max(0, smoothScroll)}px)` }}>
              {ROWS.map((row, i) => (
                <RowView key={i} row={row} p={progress(f, matchAt(i), 7)} />
              ))}
            </div>
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120, background: `linear-gradient(transparent, ${L.card})` }} />
        </div>
      </div>
    </div>
  );
};

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const n = Math.round(1284 * interpolate(f, [0, 34], [0, 1], { extrapolateRight: "clamp", easing: easeOut }));
  const sub = progress(f, 20, 14);
  return (
    <AbsoluteFill style={{ background: L.paper, padding: "0 160px", justifyContent: "center" }}>
      <div style={{ fontFamily: FONT.sans, fontSize: 30, color: L.ink2, opacity: progress(f, 0, 10) }}>March 28. Three days to close.</div>
      <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 300, lineHeight: 1, letterSpacing: "-0.045em", color: L.ink, marginTop: 20, fontVariantNumeric: "tabular-nums" }}>
        {n.toLocaleString("en-US")}
      </div>
      <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 84, letterSpacing: "-0.03em", color: L.ink, marginTop: 8, opacity: sub, transform: `translateY(${(1 - sub) * 24}px)` }}>
        transactions to <Marker p={progress(f, 34, 14)}>review.</Marker>
      </div>
    </AbsoluteFill>
  );
};

const Product: React.FC = () => {
  const f = useCurrentFrame();
  const enter = progress(f, 0, 18);
  const CLOSE = 135 + 75; // global frame 210 = 7.0s, on the sub-impact
  const push = interpolate(f, [CLOSE - 75, CLOSE - 75 + 40], [1, 1.05], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut });
  return (
    <AbsoluteFill style={{ background: L.paper, alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `translateY(${(1 - enter) * 120}px) scale(${(0.94 + 0.06 * enter) * push})`, opacity: enter, transformOrigin: "30% 40%" }}>
        <AppWindow f={f} closeAt={CLOSE} />
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: L.paper, alignItems: "center", justifyContent: "center" }}>
      <div style={{ opacity: progress(f, 0, 10), transform: `translateY(${(1 - progress(f, 0, 14)) * 20}px)` }}>
        <Wordmark size={170} />
      </div>
      <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 64, letterSpacing: "-0.03em", color: L.ink, marginTop: 36, opacity: progress(f, 6, 12) }}>
        Close the month in an <Marker p={progress(f, 12, 12)}>afternoon.</Marker>
      </div>
      <div style={{ fontFamily: FONT.sans, fontSize: 26, color: L.ink2, marginTop: 30, opacity: progress(f, 16, 12) }}>Start free · no card</div>
    </AbsoluteFill>
  );
};

export const LedgerlyTrailer: React.FC<{ muted?: boolean }> = ({ muted = false }) => (
  <AbsoluteFill>
    <Sequence durationInFrames={75}>
      <Hook />
    </Sequence>
    <Sequence from={75} durationInFrames={180}>
      <Product />
    </Sequence>
    <Sequence from={255} durationInFrames={45}>
      <End />
    </Sequence>
    <Grain opacity={0.04} blend="multiply" />
    {muted ? null : <Audio src={staticFile("showcase/ledgerly/soundtrack.wav")} />}
  </AbsoluteFill>
);

/** 4:5 paid-social ad: the closed month as one card, one line. */
export const LedgerlyAd: React.FC = () => (
  <AbsoluteFill style={{ background: L.paper, padding: "90px 84px", display: "flex", flexDirection: "column" }}>
    <Wordmark size={64} />
    <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 104, lineHeight: 1.02, letterSpacing: "-0.04em", color: L.ink, marginTop: 70 }}>
      Close the month in an <Marker p={1}>afternoon.</Marker>
    </div>
    <div
      style={{
        marginTop: "auto",
        background: L.card,
        borderRadius: 28,
        padding: "44px 48px",
        boxShadow: "0 1px 0 rgba(0,0,0,0.04), 0 24px 60px rgba(20,20,10,0.14)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ fontFamily: FONT.sans, fontSize: 26, color: L.muted }}>March 2027</div>
        <CheckPill p={1} label="Closed" />
      </div>
      <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 150, lineHeight: 1, letterSpacing: "-0.045em", color: L.ink, marginTop: 18 }}>0</div>
      <div style={{ fontFamily: FONT.sans, fontSize: 30, color: L.ink2, marginTop: 6 }}>transactions left to review</div>
      <div style={{ display: "flex", gap: 40, marginTop: 36, paddingTop: 28, borderTop: `1px solid ${L.line}`, fontFamily: FONT.sans, fontSize: 26, color: L.ink2 }}>
        <span>
          <b style={{ color: L.ink, fontWeight: 600 }}>1,284</b> matched
        </span>
        <span>
          <b style={{ color: L.ink, fontWeight: 600 }}>3.5 h</b> spent
        </span>
      </div>
    </div>
  </AbsoluteFill>
);
