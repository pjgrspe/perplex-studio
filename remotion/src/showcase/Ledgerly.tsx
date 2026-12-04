import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { FONT, Grain, prng, progress } from "./shared";

/**
 * LEDGERLY — fictional bookkeeping app (energy dial: commercial).
 * Art direction: the accountant's columnar pad, not another white-card dashboard. Pale green
 * ledger paper, green-black and red inks, serif figures with double-ruled totals, journal rows
 * that ink themselves in, and a rubber stamp that closes the month. Everything is React, so the
 * "screen recording" is fully art-directed.
 */
const L = {
  paper: "#EEF2E4",
  paperDeep: "#E3EAD6",
  rule: "#C5D3B6",
  ruleStrong: "#9DB38A",
  ink: "#17261B",
  inkSoft: "#4E5F50",
  red: "#C23B2E",
  desk: "#132017",
  marker: "#F2DC4B",
};

const money = (n: number, cents = true) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });

/** Accounting double underline under a total. */
const DoubleRule: React.FC<{ color?: string; width?: number | string; p?: number }> = ({ color = L.ink, width = "100%", p = 1 }) => (
  <div style={{ width, transform: `scaleX(${p})`, transformOrigin: "left" }}>
    <div style={{ height: 2.5, background: color }} />
    <div style={{ height: 4 }} />
    <div style={{ height: 2.5, background: color }} />
  </div>
);

const Wordmark: React.FC<{ size: number; color?: string; rule?: string }> = ({ size, color = L.ink, rule = L.red }) => (
  <div style={{ display: "inline-block" }}>
    <div style={{ fontFamily: FONT.serif, fontSize: size, lineHeight: 1, letterSpacing: "-0.02em", color }}>
      Ledger<span style={{ fontStyle: "italic" }}>ly</span>
    </div>
    <div style={{ marginTop: size * 0.08 }}>
      <DoubleRule color={rule} />
    </div>
  </div>
);

/** Ruled ledger paper with a red double margin rule. */
const LedgerPaper: React.FC<{ w: number; h: number; pitch?: number; margin?: number }> = ({ w, h, pitch = 44, margin = 96 }) => (
  <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
    <rect width={w} height={h} fill={L.paper} />
    {Array.from({ length: Math.ceil(h / pitch) }, (_, i) => (
      <line key={i} x1={0} x2={w} y1={(i + 1) * pitch} y2={(i + 1) * pitch} stroke={L.rule} strokeWidth={1.5} />
    ))}
    <line x1={margin} x2={margin} y1={0} y2={h} stroke={L.red} strokeWidth={1.5} opacity={0.7} />
    <line x1={margin + 6} x2={margin + 6} y1={0} y2={h} stroke={L.red} strokeWidth={1.5} opacity={0.7} />
  </svg>
);

const JOURNAL = [
  { d: "03/24", who: "Stripe payout", acct: "4000", dr: 12480, cr: 0 },
  { d: "03/24", who: "Figtree Cloud — hosting", acct: "6120", dr: 0, cr: 1290 },
  { d: "03/25", who: "Atlas Co. — invoice #118", acct: "4000", dr: 8200, cr: 0 },
  { d: "03/25", who: "Kestrel Insurance", acct: "6300", dr: 0, cr: 640 },
  { d: "03/26", who: "Harbor Rent — April", acct: "6000", dr: 0, cr: 4200 },
  { d: "03/26", who: "Northwind Coffee", acct: "6510", dr: 0, cr: 18.4 },
  { d: "03/27", who: "Lumen Studio — retainer", acct: "4000", dr: 5650, cr: 0 },
  { d: "03/27", who: "Courier Labs", acct: "6200", dr: 0, cr: 96 },
];

const CASH = [182, 188, 186, 195, 201, 198, 210, 219, 214, 226, 238, 233, 249, 262, 258, 284];

/** Cash balance drawn in red ink over the ledger grid. */
const CashChart: React.FC<{ w: number; h: number; p: number }> = ({ w, h, p }) => {
  const min = 170;
  const max = 290;
  const pts = CASH.map((v, i) => [(i / (CASH.length - 1)) * w, h - ((v - min) / (max - min)) * h] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const LEN = 2400;
  const lastIdx = Math.min(pts.length - 1, Math.floor(p * (pts.length - 1)));
  return (
    <svg width={w} height={h + 30} style={{ overflow: "visible" }}>
      {pts.map(([x], i) => (
        <line key={i} x1={x} x2={x} y1={0} y2={h} stroke={L.rule} strokeWidth={1} />
      ))}
      <path d={d} fill="none" stroke={L.red} strokeWidth={3.5} strokeLinejoin="round" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - p)} />
      {pts.slice(0, lastIdx + 1).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === lastIdx ? 7 : 3.5} fill={i === lastIdx ? L.paper : L.red} stroke={L.red} strokeWidth={3} />
      ))}
      {["W1", "W4", "W8", "W12", "W16"].map((t, i) => (
        <text key={t} x={(i / 4) * w} y={h + 26} fill={L.inkSoft} fontFamily="IBM Plex Mono" fontSize={15} textAnchor={i === 0 ? "start" : i === 4 ? "end" : "middle"}>
          {t}
        </text>
      ))}
    </svg>
  );
};

/** The product UI as a columnar ledger page. `f` drives every micro-animation. */
const LedgerPage: React.FC<{ f: number; stamped?: number }> = ({ f, stamped = 0 }) => {
  const W = 1600;
  const H = 900;
  const totalP = progress(f, 4, 45);
  const chartP = progress(f, 18, 70);
  const ROW0 = 20;
  const ROW_GAP = 8;
  const col = { date: 0, who: 96, acct: 430, dr: 520, cr: 680, chk: 830 };
  return (
    <div style={{ position: "relative", width: W, height: H, overflow: "hidden", color: L.ink, boxShadow: "0 50px 110px rgba(0,0,0,0.45)" }}>
      <LedgerPaper w={W} h={H} margin={64} />

      {/* masthead */}
      <div style={{ position: "absolute", left: 100, right: 56, top: 34, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <Wordmark size={54} />
        <div style={{ fontFamily: FONT.mono, fontSize: 17, letterSpacing: "0.2em", color: L.inkSoft, paddingBottom: 14 }}>GENERAL LEDGER · MARCH 2027</div>
        <div style={{ display: "flex", gap: 14, alignItems: "center", paddingBottom: 8 }}>
          <span style={{ fontFamily: FONT.mono, fontSize: 17, letterSpacing: "0.16em", color: L.inkSoft }}>FOLIO 03</span>
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: 15,
              letterSpacing: "0.14em",
              color: stamped ? L.ink : L.red,
              border: `2px solid ${stamped ? L.ink : L.red}`,
              padding: "6px 12px",
            }}
          >
            {stamped ? "MARCH CLOSED" : "3 DAYS TO CLOSE"}
          </span>
        </div>
      </div>
      <div style={{ position: "absolute", left: 100, right: 56, top: 122 }}>
        <DoubleRule color={L.ink} />
      </div>

      {/* left: cash on hand */}
      <div style={{ position: "absolute", left: 100, top: 160, width: 560 }}>
        <div style={{ fontFamily: FONT.mono, fontSize: 16, letterSpacing: "0.2em", color: L.inkSoft }}>CASH ON HAND</div>
        <div style={{ fontFamily: FONT.serif, fontSize: 104, lineHeight: 1, letterSpacing: "-0.02em", marginTop: 14, fontVariantNumeric: "tabular-nums" }}>
          {money(284190 * totalP)}
        </div>
        <div style={{ marginTop: 10 }}>
          <DoubleRule color={L.ink} width={520} p={progress(f, 40, 16)} />
        </div>
        <div style={{ marginTop: 26 }}>
          {[
            ["Revenue, month", "+18.2%"],
            ["Burn, month", "−6.4%"],
            ["Runway", "18.4 mo"],
          ].map(([k, v], i) => (
            <div key={k} style={{ display: "flex", alignItems: "baseline", height: 44, fontFamily: FONT.mono, fontSize: 19, opacity: progress(f, 16 + i * 5, 12) }}>
              <span>{k}</span>
              <span style={{ flex: 1, borderBottom: `2px dotted ${L.ruleStrong}`, margin: "0 12px", transform: "translateY(-6px)" }} />
              <span style={{ color: v.startsWith("−") ? L.red : L.ink, fontWeight: 500 }}>{v}</span>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 34 }}>
          <div style={{ fontFamily: FONT.mono, fontSize: 16, letterSpacing: "0.2em", color: L.inkSoft, marginBottom: 14 }}>CASH, 16 WEEKS</div>
          <CashChart w={520} h={190} p={chartP} />
        </div>
      </div>

      {/* right: journal */}
      <div style={{ position: "absolute", left: 700, top: 160, right: 56 }}>
        <div style={{ position: "relative", height: 44, fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.18em", color: L.inkSoft }}>
          {[
            ["DATE", col.date],
            ["PARTICULARS", col.who],
            ["ACCT", col.acct],
          ].map(([t, x]) => (
            <span key={t as string} style={{ position: "absolute", left: x as number, top: 10 }}>{t}</span>
          ))}
          <span style={{ position: "absolute", left: col.dr, width: 140, textAlign: "right", top: 10 }}>DEBIT</span>
          <span style={{ position: "absolute", left: col.cr, width: 140, textAlign: "right", top: 10 }}>CREDIT</span>
        </div>
        <div style={{ position: "relative" }}>
          {/* columnar rules */}
          {[col.who - 16, col.acct - 16, col.dr - 8, col.cr + 4, col.chk - 4].map((x, i) => (
            <div key={i} style={{ position: "absolute", left: x, top: -44, height: 44 * (JOURNAL.length + 2), width: 1.5, background: i >= 2 && i <= 3 ? L.red : L.ruleStrong, opacity: i >= 2 && i <= 3 ? 0.6 : 1 }} />
          ))}
          {JOURNAL.map((r, i) => {
            const start = ROW0 + i * ROW_GAP;
            const typed = progress(f, start, 12, (t) => t);
            const chars = Math.round(r.who.length * typed);
            const amtP = progress(f, start + 8, 6);
            const acctP = progress(f, start + 12, 6);
            const tick = progress(f, start + 16, 8);
            const amt = r.dr || r.cr;
            return (
              <div key={i} style={{ position: "relative", height: 44, fontFamily: FONT.mono, fontSize: 19 }}>
                <span style={{ position: "absolute", left: col.date, top: 11, color: L.inkSoft, opacity: typed > 0 ? 1 : 0 }}>{r.d}</span>
                <span style={{ position: "absolute", left: col.who, top: 11, whiteSpace: "nowrap" }}>
                  {r.who.slice(0, chars)}
                  {typed > 0 && typed < 1 ? <span style={{ background: L.ink, display: "inline-block", width: 10, height: 20, verticalAlign: -3 }} /> : null}
                </span>
                <span
                  style={{
                    position: "absolute",
                    left: col.acct - 6,
                    top: 7,
                    padding: "2px 6px",
                    border: `1.5px solid ${L.ink}`,
                    fontSize: 16,
                    opacity: acctP,
                    transform: `scale(${1.3 - 0.3 * acctP}) rotate(${(i % 3) - 1}deg)`,
                  }}
                >
                  {r.acct}
                </span>
                <span
                  style={{
                    position: "absolute",
                    left: r.dr ? col.dr : col.cr,
                    width: 140,
                    textAlign: "right",
                    top: 11,
                    color: r.cr ? L.red : L.ink,
                    opacity: amtP,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {r.cr ? `(${amt.toLocaleString("en-US", { minimumFractionDigits: 2 })})` : amt.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
                <svg width={28} height={28} style={{ position: "absolute", left: col.chk + 10, top: 8 }} viewBox="0 0 28 28">
                  <path d="M4 15 L11 22 L24 5" fill="none" stroke={L.red} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={40} strokeDashoffset={40 * (1 - tick)} />
                </svg>
              </div>
            );
          })}
          {/* column totals with the accountant's double rule */}
          <div style={{ position: "relative", height: 70, fontFamily: FONT.mono, fontSize: 20, fontWeight: 500, opacity: progress(f, ROW0 + JOURNAL.length * ROW_GAP + 8, 10) }}>
            <span style={{ position: "absolute", left: col.who, top: 14, letterSpacing: "0.16em", fontSize: 15, color: L.inkSoft }}>TOTALS · 8 ENTRIES, 8 RECONCILED</span>
            <span style={{ position: "absolute", left: col.dr, width: 140, textAlign: "right", top: 12 }}>26,330.00</span>
            <span style={{ position: "absolute", left: col.cr, width: 140, textAlign: "right", top: 12, color: L.red }}>(6,344.40)</span>
            <div style={{ position: "absolute", left: col.dr + 20, width: 120, top: 44 }}>
              <DoubleRule color={L.ink} />
            </div>
            <div style={{ position: "absolute", left: col.cr + 20, width: 120, top: 44 }}>
              <DoubleRule color={L.red} />
            </div>
          </div>
        </div>
      </div>

      {stamped ? <Stamp p={stamped} x={1130} y={735} /> : null}
      <Grain opacity={0.14} blend="multiply" />
    </div>
  );
};

/** Rubber stamp: overshoots in from above, lands with uneven ink coverage. */
const Stamp: React.FC<{ p: number; x: number; y: number; scale?: number }> = ({ p, x, y, scale = 1 }) => {
  const s = interpolate(p, [0, 0.55, 0.75, 1], [2.1, 0.94, 1.03, 1]);
  const o = interpolate(p, [0, 0.4], [0, 1], { extrapolateRight: "clamp" });
  const rnd = prng(17);
  const voids = Array.from({ length: 90 }, () => ({ cx: rnd() * 520, cy: rnd() * 220, r: 1 + rnd() * 4.5 }));
  return (
    <div style={{ position: "absolute", left: x - 260 * scale, top: y - 110 * scale, width: 520 * scale, height: 220 * scale, transform: `rotate(-8deg) scale(${s})`, opacity: o * 0.9, mixBlendMode: "multiply" }}>
      <svg width={520 * scale} height={220 * scale} viewBox="0 0 520 220">
        <defs>
          <mask id="stamp-ink">
            <rect width={520} height={220} fill="#fff" />
            {voids.map((v, i) => (
              <circle key={i} cx={v.cx} cy={v.cy} r={v.r} fill="#000" />
            ))}
          </mask>
        </defs>
        <g mask="url(#stamp-ink)" fill="none" stroke={L.red}>
          <rect x={8} y={8} width={504} height={204} rx={14} strokeWidth={9} />
          <rect x={24} y={24} width={472} height={172} rx={6} strokeWidth={3} />
          <text x={260} y={126} textAnchor="middle" fill={L.red} stroke="none" fontFamily="Inter Tight" fontWeight={700} fontSize={104} letterSpacing={6}>
            CLOSED
          </text>
          <text x={260} y={172} textAnchor="middle" fill={L.red} stroke="none" fontFamily="IBM Plex Mono" fontSize={24} letterSpacing={8}>
            MARCH 2027 · LEDGERLY
          </text>
        </g>
      </svg>
    </div>
  );
};

/* ------------------------------- Trailer ------------------------------- */
const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const line1 = "Your books,";
  const line2 = "closed by Friday.";
  const t1 = Math.round(line1.length * progress(f, 2, 16, (t) => t));
  const t2 = Math.round(line2.length * progress(f, 20, 20, (t) => t));
  const sweep = progress(f, 44, 14);
  return (
    <AbsoluteFill style={{ background: L.paper }}>
      <LedgerPaper w={1920} h={1080} pitch={60} margin={120} />
      <div style={{ position: "absolute", left: 200, top: 300, fontFamily: FONT.serif, fontSize: 176, lineHeight: 1.02, letterSpacing: "-0.02em", color: L.ink }}>
        <div>{line1.slice(0, t1)}</div>
        <div style={{ position: "relative", display: "inline-block" }}>
          {/* highlighter stroke: slightly skewed, ragged ends */}
          <div
            style={{
              position: "absolute",
              left: "56%",
              right: -14,
              top: "38%",
              height: "52%",
              background: L.marker,
              mixBlendMode: "multiply",
              transform: `scaleX(${sweep}) skewX(-8deg) rotate(-1deg)`,
              transformOrigin: "left",
              borderRadius: "6px 18px 10px 22px",
              opacity: 0.85,
            }}
          />
          <span style={{ position: "relative" }}>
            {line2.slice(0, Math.min(t2, 10))}
            <span style={{ fontStyle: "italic" }}>{line2.slice(10, Math.max(10, t2))}</span>
          </span>
        </div>
      </div>
      <div style={{ position: "absolute", left: 200, top: 740, fontFamily: FONT.mono, fontSize: 24, letterSpacing: "0.22em", color: L.inkSoft, opacity: progress(f, 46, 12) }}>
        MONTH-END, WITHOUT THE MONTH
      </div>
      <Grain opacity={0.14} blend="multiply" />
    </AbsoluteFill>
  );
};

const Product: React.FC = () => {
  const f = useCurrentFrame(); // 0..180
  const inP = progress(f, 0, 40);
  const tilt = interpolate(inP, [0, 1], [16, 0]);
  const scale = interpolate(f, [0, 120], [0.93, 1.0], { extrapolateRight: "clamp" });
  // push in on the stamp after it lands (stamp at local 135)
  const push = interpolate(f, [128, 180], [1, 1.22], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stamped = f >= 135 ? progress(f, 135, 9, (t) => t) : 0;
  const shake = f >= 140 && f < 146 ? Math.sin(f * 9) * (146 - f) * 1.4 : 0;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #1E3023 0%, ${L.desk} 70%)`, perspective: 2400 }}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div
          style={{
            transform: `translate(${shake}px, ${shake * 0.6}px) scale(${push}) rotateX(${tilt}deg) scale(${scale}) translateY(${tilt * 5}px)`,
            transformOrigin: "66% 80%",
            opacity: inP,
          }}
        >
          <LedgerPage f={f} stamped={stamped} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: L.desk, justifyContent: "center", alignItems: "center", color: L.paper }}>
      <div style={{ opacity: progress(f, 0, 12), transform: `translateY(${(1 - progress(f, 0, 18)) * 16}px)` }}>
        <Wordmark size={170} color={L.paper} rule={L.red} />
      </div>
      <div style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: 54, marginTop: 40, color: "#C9D6BC", opacity: progress(f, 8, 14) }}>
        Close the month in an afternoon.
      </div>
      <div style={{ marginTop: 44, fontFamily: FONT.mono, fontSize: 24, letterSpacing: "0.22em", color: L.paper, opacity: progress(f, 16, 14), borderTop: `1.5px solid #3A4D3E`, paddingTop: 22 }}>
        START FREE — NO CARD, NO ACCOUNTANT JARGON
      </div>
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
    {muted ? null : <Audio src={staticFile("showcase/ledgerly/soundtrack.wav")} />}
  </AbsoluteFill>
);

/** 4:5 paid-social ad: one ledger total, one stamp, one line. */
export const LedgerlyAd: React.FC = () => (
  <AbsoluteFill style={{ background: L.paper, color: L.ink, overflow: "hidden" }}>
    <LedgerPaper w={1080} h={1350} pitch={54} margin={72} />
    <div style={{ position: "absolute", left: 120, top: 92 }}>
      <Wordmark size={60} />
    </div>
    <div style={{ position: "absolute", left: 120, right: 72, top: 260, fontFamily: FONT.serif, fontSize: 132, lineHeight: 0.98, letterSpacing: "-0.02em" }}>
      Close the month in an <span style={{ fontStyle: "italic", color: L.red }}>afternoon.</span>
    </div>
    <div style={{ position: "absolute", left: 120, right: 90, top: 640 }}>
      {[
        ["Entries reconciled", "1,284"],
        ["Needs your review", "0"],
        ["Hours this month", "3.5"],
      ].map(([k, v]) => (
        <div key={k} style={{ display: "flex", alignItems: "baseline", height: 54, fontFamily: FONT.mono, fontSize: 26 }}>
          <span>{k}</span>
          <span style={{ flex: 1, borderBottom: `2px dotted ${L.ruleStrong}`, margin: "0 14px", transform: "translateY(-8px)" }} />
          <span style={{ fontWeight: 500 }}>{v}</span>
        </div>
      ))}
      <div style={{ marginTop: 34, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <div style={{ fontFamily: FONT.mono, fontSize: 18, letterSpacing: "0.2em", color: L.inkSoft }}>CASH ON HAND</div>
          <div style={{ fontFamily: FONT.serif, fontSize: 96, lineHeight: 1, marginTop: 8 }}>$284,190.00</div>
          <div style={{ marginTop: 10 }}>
            <DoubleRule width={470} />
          </div>
        </div>
      </div>
    </div>
    <Stamp p={1} x={770} y={1100} scale={0.82} />
    <Grain opacity={0.14} blend="multiply" />
  </AbsoluteFill>
);
