import React from "react";
import { AbsoluteFill, Audio, staticFile } from "@perplex/frames";
import { FONT } from "./shared";
import { blurIn, EASE, fitSize, type FontSpec, inkUp, ramp, useTime, waterfall } from "../studio/motion";

/**
 * PELLOWAY: fictional app that keeps your card payment steady.
 * Use case: a fintech explainer for the landing page and LinkedIn (16:9), plus a 4:5 chart ad.
 * Idea: the card's minimum payment shrinks as you pay, so the debt outlives you caring about it.
 * Hold the first payment instead and it ends 11 years sooner. One chart from start to finish, and
 * every frame of it is a real amortization: dragging the payment re-runs the loan.
 * Grid: 112.5 BPM, one beat = 16 frames. 58 beats = 928 frames = 30.9s.
 *
 * Shot plan (beats)
 *   0      "You owe $5,000." The balance is the landscape; we stand at month 0.
 *   4      one payment: the walker takes one step and the balance drops $50.
 *   6-9    travel five years along it. 9 (hit): still owe $2,736.
 *   13-17  travel to the end. 17 (hit): May 2043.
 *   19-21  pull out: the whole debt in one frame, and what it cost.
 *   26-28  the balance lifts; the payments that caused it rise underneath. They shrink.
 *   34-39  drag the payment up to $142 and hold it. 39 (hit): the debt has folded up to 2031.
 *   45-47  the block of steady payments grows until it is the whole frame.
 *   47     Pelloway, the app, "See your payoff date".
 */
const C = { ground: "#F9D3CC", ghost: "#DE897D", blue: "#2330D6", ink: "#15134A", paper: "#FFF4F1" };
const b = (n: number) => Math.round(n * 16);
export const PELLOWAY_FRAMES = b(58);

const DISPLAY: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: -0.03 };
const display = (size: number): React.CSSProperties => ({ fontFamily: FONT.display, fontWeight: 700, fontSize: size, lineHeight: 1, letterSpacing: "-0.03em", whiteSpace: "nowrap" });
const sans = (size: number, weight = 500): React.CSSProperties => ({ fontFamily: FONT.sans, fontWeight: weight, fontSize: size, lineHeight: 1.2, whiteSpace: "nowrap" });

// ─────────────────────────────────────────────── the loan

const OWED = 5000;
const RATE = 0.22 / 12;
/** Pay the card's minimum (1% of the balance plus interest) but never less than `floor`. */
function loan(floor: number) {
  const bal = [OWED];
  const pay: number[] = [];
  let interest = 0;
  let left = OWED;
  let end = 0;
  while (left > 0.005 && pay.length < 600) {
    const i = left * RATE;
    const due = Math.max(left * 0.01 + i, floor);
    const p = Math.min(due, left + i);
    end = pay.length + p / due; // the last payment is a part-payment: keeps the end point continuous
    left = left + i - p;
    interest += i;
    pay.push(p);
    bal.push(left);
  }
  return { bal, pay, interest, end, months: pay.length };
}
type Loan = ReturnType<typeof loan>;
const HELD = 142;
const MIN = loan(35);
const STEADY = loan(HELD);

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Payment k (1-based) falls k-1 months after January 2027. */
const dateOf = (k: number) => `${MONTHS[(k - 1) % 12]} ${2027 + Math.floor((k - 1) / 12)}`;
const SAVED = Math.round(MIN.interest) - Math.round(STEADY.interest);
const SOONER = Math.floor((MIN.months - STEADY.months) / 12);

const balanceAt = (l: Loan, m: number) => {
  if (m >= l.end) return 0;
  const i = Math.floor(m);
  return l.bal[i] + ((l.bal[i + 1] ?? 0) - l.bal[i]) * (m - i);
};
const areaPath = (l: Loan, X: (m: number) => number, Y: (v: number) => number) => {
  const pts = l.bal.slice(0, -1).map((v, i) => `${X(i).toFixed(2)},${Y(v).toFixed(2)}`);
  return `M${X(0)},${Y(0)}L${pts.join("L")}L${X(l.end)},${Y(0)}Z`;
};

// ─────────────────────────────────────────────── staging

const L = 96;
const R = 1824;
const AXIS = 960;
const FULL = (R - L) / MIN.end;
const mix = (a: number, c: number, p: number) => a + (c - a) * p;
const logmix = (a: number, c: number, p: number) => Math.exp(mix(Math.log(a), Math.log(c), p));

function stage(t: number) {
  const step = ramp(t, b(3.75), 12, EASE.travel); // one payment, one month
  const go1 = ramp(t, b(6), b(9) - b(6), EASE.travel);
  const go2 = ramp(t, b(13), b(17) - b(13), EASE.travel);
  const out = ramp(t, b(19), b(21) - b(19), EASE.travel);
  const lift = ramp(t, b(26), b(28) - b(26), EASE.travel);
  const m = mix(mix(step, 60, go1), MIN.end, go2);
  // The walker's place on screen plus the zoom define the camera, so the walker never leaves frame.
  const at = mix(mix(mix(L + 110 * step, 1250, go1), 1500, go2), R, out);
  const ppm = logmix(logmix(110, 19, go1), FULL, out);
  return { m, at, ppm, lift, X: (k: number) => at + (k - m) * ppm, base: mix(AXIS, 580, lift), k: mix(500, 320, lift) / OWED };
}

const Title: React.FC<{ t: number; from: number; to: number; lines: string[]; size?: number; entry?: "focus" | "fall" | "ink"; top?: number; still?: boolean }> = ({ t, from, to, lines, size = 132, entry = "ink", top = 84, still }) => {
  if (t < from || t >= to + 6) return null;
  const out = ramp(t, to, 6, EASE.exitSoft);
  const fall = waterfall(t, from, lines.map(() => "normal" as const), { gap: 5 });
  const fit = Math.min(...lines.map((l) => fitSize(l, DISPLAY, R - L, size)));
  return (
    <div style={{ position: "absolute", left: L - 6, top, ...display(fit), lineHeight: 1.06, color: C.ink, opacity: 1 - out }}>
      {lines.map((l, i) => (
        <div key={l} style={still ? undefined : entry === "fall" ? { visibility: fall[i].visible ? "visible" : "hidden", transform: `translateY(${fall[i].y}px)` } : entry === "focus" ? blurIn(t, from + i * 5, 8, 12) : { opacity: inkUp(t, from + i * 5, 7) }}>
          {l}
        </div>
      ))}
    </div>
  );
};

const PAY_H = 226;
const payY = (v: number) => AXIS - (v / HELD) * PAY_H;

const Bars: React.FC<{ l: Loan; X: (m: number) => number; ppm: number; grow: number; color: string; gap?: number; from?: number }> = ({ l, X, ppm, grow, color, gap = 2, from = 0 }) => (
  <>
    {l.pay.map((p, i) => {
      const g = ramp(grow, (i / MIN.months) * 0.6, 0.4, EASE.arrive);
      const h = (p / HELD) * PAY_H * g;
      return i < from ? null : <rect key={i} x={X(i)} y={AXIS - h} width={Math.max(0.5, ppm - gap)} height={h} fill={color} />;
    })}
  </>
);

const Chart: React.FC<{ t: number }> = ({ t }) => {
  const s = stage(t);
  const { X } = s;
  const Y = (v: number) => s.base - v * s.k;
  const drag = ramp(t, b(34), b(39) - b(34), EASE.travel);
  const floor = mix(35, HELD, drag);
  const live = drag > 0 ? loan(floor) : MIN;
  const dragging = drag > 0;
  const grow = ramp(t, b(27), 34, EASE.linear);
  const labels = ramp(t, b(27), 8);
  const end = t >= b(26) ? live.end : s.m;
  const dot = { x: X(end), y: Y(balanceAt(live, end)) };
  const tag = ramp(t, b(6), 6) * (1 - ramp(t, b(9) - 2, 5) + ramp(t, b(13), 6)) * (1 - ramp(t, b(17) - 2, 5));
  const k = Math.max(1, Math.ceil(s.m));
  const handle = ramp(t, b(33), 8) * (1 - ramp(t, b(44.5), 6));
  const ghostTag = ramp(t, b(39.5), 8);
  const odd = Math.min(1, Math.max(0, (s.ppm * 12 - 110) / 60));
  const gone = 1 - ramp(t, b(44.5), 6);
  return (
    <>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {dragging ? <path d={areaPath(MIN, X, Y)} fill={C.ghost} /> : null}
        <path d={areaPath(live, X, Y)} fill={C.blue} />
        {grow > 0 ? (
          <>
            {dragging ? <Bars l={MIN} X={X} ppm={s.ppm} grow={1} color={C.ghost} from={live.months} /> : null}
            <Bars l={live} X={X} ppm={s.ppm} grow={grow} color={C.blue} />
          </>
        ) : null}
        <line x1={0} x2={1920} y1={AXIS} y2={AXIS} stroke={C.ink} strokeWidth={2} opacity={0.9} />
        {handle > 0 ? <line x1={L} x2={R - 28} y1={payY(floor)} y2={payY(floor)} stroke={C.ink} strokeWidth={3} opacity={handle} /> : null}
        <circle cx={dot.x} cy={dot.y} r={17} fill={C.ink} stroke={C.ground} strokeWidth={5} />
      </svg>
      {Array.from({ length: 18 }, (_, i) => {
        const x = X(i * 12);
        return x < 40 || x > 1860 ? null : (
          <div key={i} style={{ position: "absolute", left: x, top: AXIS + 12, ...sans(26), color: C.ink, opacity: i % 2 ? odd : 1 }}>
            {2027 + i}
          </div>
        );
      })}
      <div style={{ position: "absolute", left: dot.x - 14, top: dot.y + 44, ...sans(48, 600), color: C.paper, opacity: ramp(t, b(4.25), 7) * (1 - ramp(t, b(5.5), 6)) }}>{usd(OWED - MIN.bal[1])} off the balance</div>
      <div style={{ position: "absolute", left: Math.max(dot.x, L + 120), top: dot.y - 122, transform: "translateX(-50%)", textAlign: "center", color: C.ink, opacity: tag }}>
        <div style={sans(42, 600)}>{usd(balanceAt(MIN, s.m))} left</div>
        <div style={{ ...sans(28), marginTop: 2 }}>{dateOf(k)}</div>
      </div>
      <div style={{ position: "absolute", left: Math.min(dot.x, R - 200) - 200, width: 400, top: 606, textAlign: dot.x > R - 200 ? "right" : "center", color: C.ink, ...sans(32, 600), opacity: labels * gone }}>Paid off {dateOf(live.months)}</div>
      <div style={{ position: "absolute", left: L, top: 208, ...sans(28, 600), color: C.ink, opacity: labels * gone }}>Balance</div>
      <div style={{ position: "absolute", left: L, top: payY(HELD) - 48, ...sans(28, 600), color: C.ink, opacity: labels * gone }}>
        Monthly payment<span style={{ fontWeight: 500, opacity: 1 - handle }}>, $142 at first</span>
      </div>
      <div style={{ position: "absolute", right: 1920 - R, top: payY(35) - 46, ...sans(28), color: C.ink, opacity: labels * (1 - ramp(t, b(32.5), 6)) }}>$35 by the end</div>
      {ghostTag > 0 ? (
        <div style={{ position: "absolute", right: 1920 - R, top: 608, textAlign: "right", color: C.ink, opacity: ghostTag * gone, ...sans(28) }}>Paying the minimum: {dateOf(MIN.months)}</div>
      ) : null}
      {handle > 0 ? (
        <div style={{ position: "absolute", left: R - 250, top: payY(floor) - 56, width: 250, height: 56, borderRadius: 28, background: C.ink, color: C.paper, display: "flex", alignItems: "center", justifyContent: "center", ...sans(30, 600), fontVariantNumeric: "tabular-nums", opacity: handle }}>
          {usd(floor)} a month
        </div>
      ) : null}
    </>
  );
};

const Mark: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 40 40">
    {[0, 1, 2].map((i) => (
      <rect key={i} x={2 + i * 13} y={4} width={10} height={32} fill={color} />
    ))}
  </svg>
);

/** The app: the same loan, held. Drawn at 430 x 900. */
const Phone: React.FC<{ on: number; knob: number }> = ({ on, knob }) => {
  const plan = loan(mix(35, HELD, on));
  const w = 350;
  const X = (m: number) => (m / MIN.end) * w;
  const Y = (v: number) => 170 - (v / OWED) * 160;
  const row: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", height: 90, borderTop: `1.5px solid ${C.ground}`, ...sans(22) };
  return (
    <div style={{ width: 430, height: 900, borderRadius: 62, background: C.ink, padding: 12, boxSizing: "border-box" }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 50, background: C.paper, color: C.ink, padding: "26px 28px", boxSizing: "border-box", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", ...sans(19, 600) }}>
          <span>9:41</span>
          <Mark size={22} color={C.blue} />
        </div>
        <div style={{ ...sans(22), marginTop: 44 }}>Everyday card paid off by</div>
        <div style={{ ...display(fitSize("September 2036", DISPLAY, w, 54)), marginTop: 8, marginLeft: -2 }}>{dateOf(plan.months)}</div>
        <svg width={w} height={172} style={{ marginTop: 34, display: "block" }}>
          <path d={areaPath(MIN, X, Y)} fill={C.ghost} />
          <path d={areaPath(plan, X, Y)} fill={C.blue} />
        </svg>
        <div style={{ display: "flex", justifyContent: "space-between", ...sans(18), margin: "10px 0 26px" }}>
          <span>2027</span>
          <span>2043</span>
        </div>
        <div style={row}>
          <span>Balance</span>
          <span style={{ fontWeight: 600 }}>{usd(OWED)}</span>
        </div>
        <div style={row}>
          <span>Monthly payment</span>
          <span style={{ fontWeight: 600 }}>{knob > 0.5 ? usd(HELD) : "Minimum"}</span>
        </div>
        <div style={row}>
          <span>Interest saved</span>
          <span style={{ fontWeight: 600 }}>{usd(Math.round(MIN.interest) - Math.round(plan.interest))}</span>
        </div>
        <div style={row}>
          <span>Hold it steady</span>
          <span style={{ width: 62, height: 36, borderRadius: 18, background: knob > 0.5 ? C.blue : C.ghost, position: "relative" }}>
            <span style={{ position: "absolute", top: 4, left: 4 + 26 * knob, width: 28, height: 28, borderRadius: 14, background: C.paper }} />
          </span>
        </div>
      </div>
    </div>
  );
};

const End: React.FC<{ t: number }> = ({ t }) => {
  if (t < b(45)) return null;
  // the block of held payments becomes the frame
  const p = ramp(t, b(45), b(47) - b(45), EASE.quintInOut);
  const x = mix(L, -80, p);
  const y = mix(payY(HELD), -80, p);
  const rise = ramp(t, b(47), 22);
  const fall = waterfall(t, b(47), ["normal", "normal", "anchor"], { gap: 6 });
  const cta = ramp(t, b(51.5), 12);
  return (
    <>
      <div style={{ position: "absolute", left: x, top: y, width: mix(FULL * STEADY.end, 2080, p), height: mix(PAY_H, 1240, p), background: C.blue, opacity: ramp(t, b(45), 2, EASE.linear) }} />
      {t >= b(47) ? (
        <>
          <div style={{ position: "absolute", left: 1270, top: 90 + 990 * (1 - rise) }}>
            <Phone knob={ramp(t, b(49.5), 6, EASE.travel)} on={ramp(t, b(49.5) + 4, 22, EASE.travel)} />
          </div>
          <div style={{ position: "absolute", left: L, top: 130, display: "flex", alignItems: "center", gap: 18, color: C.paper, ...display(56), opacity: inkUp(t, b(47), 8) }}>
            <Mark size={46} color={C.ground} />
            Pelloway
          </div>
          <div style={{ position: "absolute", left: L - 7, top: 300, color: C.paper, ...display(110) }}>
            {["Hold your card", "payment steady.", "Finish years sooner."].map((l, i) => (
              <div key={l} style={{ lineHeight: 1.06, color: i === 2 ? C.ground : C.paper, visibility: fall[i].visible ? "visible" : "hidden", transform: `translateY(${fall[i].y}px)` }}>{l}</div>
            ))}
          </div>
          <div style={{ position: "absolute", left: L, top: 742, opacity: cta, transform: `scale(${0.95 + 0.05 * cta})`, transformOrigin: "0 50%" }}>
            <div style={{ height: 112, padding: "0 54px", borderRadius: 56, background: C.ground, color: C.ink, display: "flex", alignItems: "center", ...sans(42, 600) }}>See your payoff date</div>
          </div>
          <div style={{ position: "absolute", left: L, top: 884, ...sans(32), color: C.paper, opacity: cta }}>Free on iPhone and Android</div>
          <div style={{ position: "absolute", left: L, top: 966, width: 820, ...sans(22), whiteSpace: "normal", lineHeight: 1.35, color: C.paper, opacity: cta }}>{NOTE}</div>
        </>
      ) : null}
    </>
  );
};

const NOTE = "Example: $5,000 at 22% APR, no new purchases. Minimum is 1% of the balance plus interest, at least $35.";

export const PellowayExplainer: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useTime();
  const saved = ramp(t, b(41), 9) * (1 - ramp(t, b(44.5), 6));
  return (
    <AbsoluteFill style={{ background: C.ground, overflow: "hidden" }}>
      <Chart t={t} />
      <Title t={t} from={0} to={b(5.5)} lines={["You owe $5,000."]} still />
      <Title t={t} from={b(2)} to={b(5.5)} lines={["You pay the $142 minimum."]} top={224} />
      <Title t={t} from={b(6)} to={b(8.5)} lines={["And the next one."]} />
      <Title t={t} from={b(9)} to={b(13)} lines={["Five years later,", `you still owe ${usd(MIN.bal[60])}.`]} entry="fall" />
      <Title t={t} from={b(13.5)} to={b(16.5)} lines={["And the next. And the next."]} />
      <Title t={t} from={b(17)} to={b(20)} lines={[`Paid off in ${dateOf(MIN.months)}.`]} entry="fall" />
      <Title t={t} from={b(21)} to={b(26)} lines={["Borrowed: $5,000.", `Interest: ${usd(MIN.interest)}.`]} entry="focus" />
      <Title t={t} from={b(27.5)} to={b(33)} lines={["The minimum shrinks as you pay."]} size={100} top={68} />
      <Title t={t} from={b(33.5)} to={b(38.5)} lines={["So don’t let it."]} size={100} top={68} />
      <Title t={t} from={b(39)} to={b(44.5)} lines={[`Hold it at $142. Done ${SOONER} years sooner.`]} size={100} top={68} entry="fall" />
      {saved > 0 ? (
        <div style={{ position: "absolute", right: 1920 - R, top: 268, textAlign: "right", color: C.ink, opacity: saved }}>
          <div style={display(120)}>{usd(SAVED)}</div>
          <div style={{ ...sans(36, 600), marginTop: 10 }}>less interest</div>
        </div>
      ) : null}
      <div style={{ position: "absolute", left: L, top: 1024, ...sans(24), color: C.ink }}>{NOTE}</div>
      <End t={t} />
      {muted ? null : <Audio src={staticFile("showcase/pelloway/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};

// ─────────────────────────────────────────────── chart ad (4:5)

export const PellowayAd: React.FC = () => {
  const X = (m: number) => 72 + (m / MIN.end) * 936;
  const Y = (v: number) => 990 - (v / OWED) * 530;
  return (
    <AbsoluteFill style={{ background: C.ground, color: C.ink }}>
      <div style={{ position: "absolute", left: 72, top: 72, display: "flex", alignItems: "center", gap: 14, ...display(42) }}>
        <Mark size={34} color={C.blue} />
        Pelloway
      </div>
      <div style={{ position: "absolute", left: 67, top: 168, ...display(112), lineHeight: 1.04 }}>
        Pay off your card
        <br />
        {SOONER} years sooner.
      </div>
      <svg width={1080} height={1350} style={{ position: "absolute", inset: 0 }}>
        <path d={areaPath(MIN, X, Y)} fill={C.ghost} />
        <path d={areaPath(STEADY, X, Y)} fill={C.blue} />
        <line x1={72} x2={1008} y1={990} y2={990} stroke={C.ink} strokeWidth={2} />
        {[STEADY.end, MIN.end].map((m) => (
          <circle key={m} cx={X(m)} cy={990} r={13} fill={C.ink} stroke={C.ground} strokeWidth={4} />
        ))}
      </svg>
      <div style={{ position: "absolute", left: 360, top: 520, ...sans(34, 600), lineHeight: 1.3 }}>
        What you still owe
        <br />
        on a $5,000 balance
      </div>
      <div style={{ position: "absolute", left: 72, top: 1014, ...sans(30) }}>2027</div>
      <div style={{ position: "absolute", left: X(STEADY.end), top: 1010, transform: "translateX(-50%)", textAlign: "center" }}>
        <div style={sans(34, 600)}>{dateOf(STEADY.months)}</div>
        <div style={{ ...sans(28), marginTop: 4 }}>Pay $142 a month</div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 1010, textAlign: "right" }}>
        <div style={sans(34, 600)}>{dateOf(MIN.months)}</div>
        <div style={{ ...sans(28), marginTop: 4 }}>Pay the minimum</div>
      </div>
      <div style={{ position: "absolute", left: 72, top: 1148, right: 72, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ height: 92, padding: "0 42px", borderRadius: 46, background: C.blue, color: C.paper, display: "flex", alignItems: "center", ...sans(36, 600) }}>See your payoff date</div>
        <div style={{ ...sans(30) }}>Free on iPhone and Android</div>
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, top: 1266, ...sans(21), whiteSpace: "normal", lineHeight: 1.35 }}>{NOTE}</div>
    </AbsoluteFill>
  );
};
