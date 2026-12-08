import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "@perplex/frames";
import { FONT, Grain } from "./shared";
import {
  blurIn,
  Cam,
  camera,
  cutTheCurve,
  dip,
  EASE,
  type FontSpec,
  GAP,
  inkUp,
  layoutStack,
  letters,
  ramp,
  slotRoll,
  type StackPlaced,
  waterfall,
  zoomThrough,
} from "../studio/motion";

/**
 * TESSEL — fictional project-management app (energy dial: commercial).
 * Feature launch: "Ripple". Drag one task and every dependent task, the launch date and the
 * owners' notifications follow. Use case: a SaaS feature-launch film for the changelog, X and
 * LinkedIn (16:9), plus a 4:5 announcement card. 120 BPM grid: one beat = 15 frames.
 */
const T = {
  canvas: "#0E0F12",
  window: "#16181D",
  panel: "#1C1F25",
  line: "#262A31",
  text: "#ECEAE4",
  muted: "#8A8F98",
  accent: "#FF5B1F",
  red: "#FF4D5E",
  green: "#3DDC97",
  design: "#A79BFF",
  eng: "#5ED3B0",
  mkt: "#FFC468",
};
const BEAT = 15;
const b = (n: number) => Math.round(n * BEAT);
export const TESSEL_FRAMES = b(40); // 20s

const DISPLAY: FontSpec = { family: FONT.display, weight: 700, letterSpacingEm: -0.03 };
const MONO: FontSpec = { family: FONT.mono, weight: 500, letterSpacingEm: 0.06 };

// ─────────────────────────────────────────────────────────────── the plan

type Task = { name: string; team: "design" | "eng" | "mkt"; start: number; len: number; deps: number[]; owner: string; milestone?: boolean };
const TASKS: Task[] = [
  { name: "Research brief", team: "design", start: 0, len: 3, deps: [], owner: "AM" },
  { name: "Design review", team: "design", start: 3, len: 2, deps: [0], owner: "JK" },
  { name: "Build checkout", team: "eng", start: 5, len: 4, deps: [1], owner: "RS" },
  { name: "QA pass", team: "eng", start: 9, len: 2, deps: [2], owner: "LT" },
  { name: "Launch email", team: "mkt", start: 9, len: 2, deps: [2], owner: "NP" },
  { name: "Launch", team: "mkt", start: 11, len: 0, deps: [3, 4], owner: "", milestone: true },
];
const DAYS = 17;
const NAME_W = 300;
const DAY_W = 76;
const ROW_H = 86;
const HEAD_H = 64;
const TOOL_H = 58;
const DATE_H = 46;
export const WIN_W = NAME_W + DAYS * DAY_W + 28; // 1620
export const WIN_H = HEAD_H + TOOL_H + DATE_H + TASKS.length * ROW_H + 40; // 724
const GRID_TOP = HEAD_H + TOOL_H + DATE_H;
const teamColor = (t: Task["team"]) => (t === "design" ? T.design : t === "eng" ? T.eng : T.mkt);
const dayX = (d: number) => NAME_W + d * DAY_W;
const rowY = (i: number) => GRID_TOP + i * ROW_H + ROW_H / 2;
const date = (d: number) => `Mar ${3 + d}`;

/** Cubic connector from the end of task a to the start of task b. */
function connector(ax: number, ay: number, bx: number, by: number) {
  const k = Math.max(40, Math.abs(bx - ax) * 0.5);
  return { p0: [ax, ay], p1: [ax + k, ay], p2: [bx - k, by], p3: [bx, by] } as const;
}
function cubicAt(c: ReturnType<typeof connector>, u: number) {
  const m = 1 - u;
  const x = m * m * m * c.p0[0] + 3 * m * m * u * c.p1[0] + 3 * m * u * u * c.p2[0] + u * u * u * c.p3[0];
  const y = m * m * m * c.p0[1] + 3 * m * m * u * c.p1[1] + 3 * m * u * u * c.p2[1] + u * u * u * c.p3[1];
  return [x, y];
}
const pathD = (c: ReturnType<typeof connector>) => `M ${c.p0[0]} ${c.p0[1]} C ${c.p1[0]} ${c.p1[1]}, ${c.p2[0]} ${c.p2[1]}, ${c.p3[0]} ${c.p3[1]}`;

const Avatar: React.FC<{ initials: string; size?: number; color?: string }> = ({ initials, size = 30, color = "#3A3F49" }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: "50%",
      background: color,
      color: T.text,
      fontFamily: FONT.sans,
      fontWeight: 600,
      fontSize: size * 0.38,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    }}
  >
    {initials}
  </div>
);

export const LogoMark: React.FC<{ size: number }> = ({ size }) => {
  const s = size / 2 - size * 0.04;
  const r = size * 0.12;
  const tile = (x: number, y: number, c: string) => <div style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: r, background: c }} />;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      {tile(0, 0, T.text)}
      {tile(size - s, 0, T.text)}
      {tile(0, size - s, T.text)}
      {tile(size - s + size * 0.06, size - s + size * 0.06, T.accent)}
    </div>
  );
};

type GanttState = {
  offsets: number[]; // days added to each task's start
  lift?: number[]; // 0..1 drag lift per task
  conflict?: number; // 0..1: the broken-plan overlay
  lit?: number[]; // 0..1 per connector index (in CONNS order): stroke drawn in accent
  pulse?: { conn: number; u: number } | null;
  launchLabel?: React.ReactNode;
  conflictBadge?: number;
  toast?: number; // 0..1
  ghost?: { task: number; days: number } | null; // drop preview while dragging
};
const CONNS: { a: number; b: number }[] = TASKS.flatMap((t, bi) => t.deps.map((a) => ({ a, b: bi })));

const Gantt: React.FC<{ s: GanttState }> = ({ s }) => {
  const off = (i: number) => s.offsets[i] ?? 0;
  const barX = (i: number) => dayX(TASKS[i].start + off(i)) + 6;
  const barEnd = (i: number) => dayX(TASKS[i].start + off(i) + TASKS[i].len) - 6;
  const conflict = s.conflict ?? 0;
  return (
    <div
      style={{
        position: "relative",
        width: WIN_W,
        height: WIN_H,
        borderRadius: 22,
        background: T.window,
        boxShadow: "0 0 0 1px rgba(255,255,255,0.06), 0 60px 140px rgba(0,0,0,0.55)",
        overflow: "hidden",
        fontFamily: FONT.sans,
      }}
    >
      {/* app chrome */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: HEAD_H, display: "flex", alignItems: "center", padding: "0 26px", gap: 16, borderBottom: `1px solid ${T.line}` }}>
        <LogoMark size={26} />
        <div style={{ color: T.text, fontWeight: 600, fontSize: 19 }}>Tessel</div>
        <div style={{ color: T.muted, fontSize: 19 }}>/</div>
        <div style={{ color: T.text, fontSize: 19 }}>Checkout v2</div>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex" }}>
          {["AM", "JK", "RS", "LT", "NP"].map((a, i) => (
            <div key={a} style={{ marginLeft: i ? -8 : 0, border: `2px solid ${T.window}`, borderRadius: "50%" }}>
              <Avatar initials={a} size={30} />
            </div>
          ))}
        </div>
        <div style={{ color: T.canvas, background: T.text, fontWeight: 600, fontSize: 16, padding: "8px 16px", borderRadius: 10 }}>Share</div>
      </div>
      {/* toolbar */}
      <div style={{ position: "absolute", left: 0, right: 0, top: HEAD_H, height: TOOL_H, display: "flex", alignItems: "center", padding: "0 26px", gap: 26, borderBottom: `1px solid ${T.line}` }}>
        {["Board", "Timeline", "Docs"].map((tab) => (
          <div key={tab} style={{ fontSize: 17, fontWeight: 500, color: tab === "Timeline" ? T.text : T.muted, borderBottom: tab === "Timeline" ? `2px solid ${T.accent}` : "2px solid transparent", padding: "17px 0" }}>
            {tab}
          </div>
        ))}
        <div style={{ flex: 1 }} />
        {s.conflictBadge ? (
          <div style={{ opacity: s.conflictBadge, display: "flex", alignItems: "center", gap: 8, color: T.red, background: "rgba(255,77,94,0.12)", fontWeight: 600, fontSize: 16, padding: "7px 14px", borderRadius: 999 }}>
            <span style={{ fontFamily: FONT.mono }}>!</span> 3 conflicts
          </div>
        ) : null}
      </div>
      {/* dates */}
      {Array.from({ length: DAYS }, (_, d) => {
        const wkend = (d + 0) % 7 === 5 || (d + 0) % 7 === 6;
        return (
          <React.Fragment key={d}>
            <div style={{ position: "absolute", left: dayX(d), top: GRID_TOP, width: DAY_W, bottom: 0, background: wkend ? "rgba(255,255,255,0.025)" : "transparent", borderLeft: `1px solid ${T.line}` }} />
            <div style={{ position: "absolute", left: dayX(d), top: HEAD_H + TOOL_H, width: DAY_W, height: DATE_H, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.mono, fontSize: 14, color: T.muted }}>
              {3 + d}
            </div>
          </React.Fragment>
        );
      })}
      <div style={{ position: "absolute", left: NAME_W, top: HEAD_H + TOOL_H + 12, fontFamily: FONT.mono, fontSize: 12, color: T.muted, opacity: 0 }}>MAR</div>
      {/* rows */}
      {TASKS.map((tk, i) => (
        <div key={tk.name} style={{ position: "absolute", left: 0, width: NAME_W, top: GRID_TOP + i * ROW_H, height: ROW_H, display: "flex", alignItems: "center", gap: 12, padding: "0 26px", borderTop: `1px solid ${T.line}` }}>
          <div style={{ width: 10, height: 10, borderRadius: 3, background: teamColor(tk.team) }} />
          <div style={{ color: T.text, fontSize: 20, fontWeight: 500 }}>{tk.name}</div>
        </div>
      ))}
      {/* connectors */}
      <svg style={{ position: "absolute", inset: 0 }} width={WIN_W} height={WIN_H}>
        {CONNS.map((c, ci) => {
          const target = TASKS[c.b];
          const bx = target.milestone ? dayX(target.start + off(c.b)) - 16 : barX(c.b);
          const cc = connector(barEnd(c.a), rowY(c.a), bx, rowY(c.b));
          const backwards = bx < barEnd(c.a);
          const lit = s.lit?.[ci] ?? 0;
          return (
            <g key={ci}>
              <path d={pathD(cc)} fill="none" stroke={backwards && conflict > 0 ? T.red : "#4A505B"} strokeWidth={2.5} strokeDasharray={backwards && conflict > 0 ? "6 6" : undefined} opacity={backwards && conflict > 0 ? conflict : 1} />
              {lit > 0 ? <path d={pathD(cc)} fill="none" stroke={T.accent} strokeWidth={3.5} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - lit} /> : null}
            </g>
          );
        })}
        {s.pulse
          ? (() => {
              const c = CONNS[s.pulse.conn];
              const target = TASKS[c.b];
              const bx = target.milestone ? dayX(target.start + off(c.b)) - 16 : barX(c.b);
              const [x, y] = cubicAt(connector(barEnd(c.a), rowY(c.a), bx, rowY(c.b)), s.pulse.u);
              return (
                <g>
                  <circle cx={x} cy={y} r={16} fill={T.accent} opacity={0.25} />
                  <circle cx={x} cy={y} r={7} fill={T.accent} />
                </g>
              );
            })()
          : null}
      </svg>
      {/* drop preview: where the dragged bar will land */}
      {s.ghost ? (
        <div
          style={{
            position: "absolute",
            left: dayX(TASKS[s.ghost.task].start + s.ghost.days) + 6,
            top: rowY(s.ghost.task) - 22,
            width: TASKS[s.ghost.task].len * DAY_W - 12,
            height: 44,
            borderRadius: 12,
            border: `2px dashed ${teamColor(TASKS[s.ghost.task].team)}`,
            opacity: 0.7,
          }}
        />
      ) : null}
      {/* bars */}
      {TASKS.map((tk, i) => {
        const lift = s.lift?.[i] ?? 0;
        if (tk.milestone) {
          const x = dayX(tk.start + off(i));
          return (
            <React.Fragment key={i}>
              <div style={{ position: "absolute", left: x - 15, top: rowY(i) - 15, width: 30, height: 30, transform: "rotate(45deg)", borderRadius: 6, background: T.accent }} />
              <div style={{ position: "absolute", left: x + 30, top: rowY(i) - 21, height: 42, display: "flex", alignItems: "center", padding: "0 14px", borderRadius: 10, background: T.panel, border: `1px solid ${T.line}`, fontFamily: FONT.mono, fontSize: 17, color: T.text, whiteSpace: "nowrap" }}>
                {s.launchLabel ?? `Launch · ${date(tk.start + off(i))}`}
              </div>
            </React.Fragment>
          );
        }
        const x = barX(i);
        const w = tk.len * DAY_W - 12;
        // broken plan: task overlaps the one it depends on
        const depEnd = tk.deps.length ? Math.max(...tk.deps.map((d) => TASKS[d].start + off(d) + TASKS[d].len)) : -1;
        const overlap = conflict > 0 && tk.start + off(i) < depEnd;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: rowY(i) - 22,
              width: w,
              height: 44,
              borderRadius: 12,
              background: teamColor(tk.team),
              transform: `translateY(${-6 * lift}px) scale(${1 + 0.03 * lift})`,
              boxShadow: lift > 0 ? `0 ${14 * lift}px ${30 * lift}px rgba(0,0,0,0.5)` : "none",
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "0 8px",
              overflow: "hidden",
            }}
          >
            <Avatar initials={tk.owner} size={28} color="rgba(0,0,0,0.28)" />
            <div style={{ fontFamily: FONT.mono, fontSize: 15, fontWeight: 600, color: "rgba(0,0,0,0.7)" }}>{tk.len}d</div>
            {overlap ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: conflict,
                  background: `repeating-linear-gradient(135deg, rgba(255,77,94,0.85) 0 8px, rgba(255,77,94,0.35) 8px 16px)`,
                  boxShadow: `inset 0 0 0 3px ${T.red}`,
                  borderRadius: 12,
                }}
              />
            ) : null}
          </div>
        );
      })}
      {/* toast */}
      {s.toast ? (
        <div
          style={{
            position: "absolute",
            right: 22,
            top: HEAD_H + 8,
            height: TOOL_H - 16,
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "0 18px 0 8px",
            borderRadius: 999,
            background: T.text,
            color: T.canvas,
            fontSize: 18,
            fontWeight: 500,
            opacity: s.toast,
            transform: `translateY(${(1 - s.toast) * -14}px)`,
            boxShadow: "0 20px 50px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ width: 28, height: 28, borderRadius: "50%", background: T.green, color: T.canvas, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16 }}>✓</div>
          4 tasks moved · 4 owners notified
        </div>
      ) : null}
    </div>
  );
};

const Cursor: React.FC<{ x: number; y: number; press: number }> = ({ x, y, press }) => (
  <svg width={34} height={40} viewBox="0 0 34 40" style={{ position: "absolute", left: x - 4, top: y - 2, transform: `scale(${1 - 0.12 * press})`, transformOrigin: "4px 2px", filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5))" }}>
    <path d="M4 2 L4 31 L11.5 24 L17 37 L22 35 L16.5 22.5 L27 22.5 Z" fill="#fff" stroke="#111" strokeWidth={2} strokeLinejoin="round" />
  </svg>
);

/** The date chip rolls from Mar 14 to Mar 17 like a slot, so the change is impossible to miss. */
const DateRoll: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const days = [14, 15, 16, 17];
  const idx = slotRoll(t, [at, at + 3, at + 6], 6);
  return (
    <span style={{ display: "inline-flex", alignItems: "center" }}>
      Launch · Mar&nbsp;
      <span style={{ position: "relative", display: "inline-block", width: "2ch", height: 22, overflow: "hidden", verticalAlign: "middle" }}>
        {days.map((d, i) => (
          <span key={d} style={{ position: "absolute", left: 0, top: (i - idx) * 22, lineHeight: "22px", color: i === 3 && idx > 2.5 ? T.accent : T.text }}>
            {d}
          </span>
        ))}
      </span>
    </span>
  );
};

// ─────────────────────────────────────────────────────────────── film (16:9)
//
// Shot plan (beats; one beat = 15f). Every seam has a cause on screen:
//   0-6    problem   tight on "Design review"; it gets dragged 3 days; nothing downstream moves,
//                    camera pulls out to reveal red conflicts, "3 conflicts", worried messages
//   6      seam      3f dip, hard cut on the hit
//   6-12   reveal    a click in the dark sends ripple rings out; "Ripple" focuses in per letter
//   12     seam      zoom-through into the app (same Z sign as the rings)
//   12-24  demo      same drag; a pulse travels the dependency lines and each bar moves the moment
//                    it arrives (causal chain); the camera rides the cascade, arrives on the date
//                    chip as it rolls 14 -> 17; pulls back for the toast
//   24     seam      cut the curve to the proof
//   24-32  proof     three claims ink in on the left as the matching UI card cuts in on the right
//   32     seam      pull (inverse zoom-through) to the end card
//   32-40  end       mark + headline + CTA; dead still for the last 2s

const FW = 1920;
const FH = 1080;
// The app window sits centred in a world the camera moves over.
const WX = (FW - WIN_W) / 2;
const WY = (FH - WIN_H) / 2;
const winPoint = (x: number, y: number) => ({ x: WX + x, y: WY + y });
/** Camera key that puts world point (x, y) at frame centre at `scale` (Cam scales about the centre). */
// Clamped so a zoomed window always fills the frame: no empty canvas past its edges.
const clampAxis = (v: number, s: number, lo: number, hi: number, c: number, span: number) => {
  if (s * (hi - lo) <= span) return (lo + hi - 2 * c) * s * 0.5; // smaller than the frame: centre it
  return Math.min(c + s * (hi - c) - span, Math.max(c + s * (lo - c), v));
};
const focus = (x: number, y: number, scale: number, t: number, ease?: (x: number) => number) => ({
  t,
  x: clampAxis((x - FW / 2) * scale, scale, WX, WX + WIN_W, FW / 2, FW),
  y: clampAxis((y - FH / 2) * scale, scale, WY, WY + WIN_H, FH / 2, FH),
  scale,
  ease,
});

/**
 * Drag Design review by +3 days, the way a real app behaves: the cursor and the bar glide on one
 * continuous ease (never stop-start), a ghost outline previews the column it will land in, and
 * the bar settles onto that column only after release.
 */
function dragState(t: number, start: number) {
  const press = ramp(t, start, 3, EASE.arrive) * (1 - ramp(t, start + 30, 3, EASE.arrive));
  const days = ramp(t, start + 3, 26, EASE.travel) * 3;
  const dragging = t >= start + 3 && t < start + 31;
  return { press, days, lift: press, ghost: dragging ? Math.round(days) : null };
}

export const TesselLaunch: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const t = useCurrentFrame();

  const inProblem = t < b(6);
  const inReveal = t >= b(6) && t < b(12);
  const inDemo = t >= b(12) && t < b(24);
  const inProof = t >= b(24) && t < b(32);
  const inEnd = t >= b(32);

  // ── PROBLEM
  const pDrag = dragState(t, 10);
  const pConflict = ramp(t, 44, 8, EASE.arrive);
  const bar2 = winPoint(dayX(TASKS[1].start + pDrag.days) + 6 + 40, rowY(1));
  const pCam = camera(t, [
    focus(610, winPoint(0, rowY(1.6)).y, 1.75, 0),
    focus(760, winPoint(0, rowY(1.6)).y, 1.75, 42),
    focus(FW / 2, FH / 2, 1, 74, EASE.arrive),
  ]);

  // ── REVEAL
  const rings = [0, 5, 10].map((d) => ramp(t, b(6) + 2 + d, 34, EASE.arrive));
  const revealOut = zoomThrough(t, b(12), { exitDur: 7 });

  // ── DEMO
  const D0 = b(12);
  const demoIn = zoomThrough(t, D0, { enterDur: 16 });
  const dDrag = dragState(t, D0 + 24);
  const rel = D0 + 24 + 33; // release frame
  // causal chain: connector i lights over 8f, then its target moves over 10f
  const chain = [
    { conn: 1, at: rel + 2, moves: [2] }, // design review -> build checkout
    { conn: 2, at: rel + 14, moves: [3] }, // build -> QA
    { conn: 3, at: rel + 14, moves: [4] }, // build -> email
    { conn: 4, at: rel + 26, moves: [] }, // QA -> launch
    { conn: 5, at: rel + 26, moves: [5] }, // email -> launch
  ];
  const offsets = TASKS.map((_, i) => {
    if (i === 1) return dDrag.days;
    const link = chain.find((c) => c.moves.includes(i));
    if (!link) return 0;
    return 3 * ramp(t, link.at + 8, 10, EASE.arriveHard);
  });
  const lit = CONNS.map((_, ci) => {
    const link = chain.find((c) => c.conn === ci);
    return link ? ramp(t, link.at, 8, EASE.travel) : 0;
  });
  const activePulse = chain.find((c) => t >= c.at && t < c.at + 8 && c.conn !== 3);
  const pulse = activePulse ? { conn: activePulse.conn, u: (t - activePulse.at) / 8 } : null;
  const rollAt = rel + 36;
  const toast = ramp(t, rel + 52, 10, EASE.arrive);
  const dBar = winPoint(dayX(TASKS[1].start + dDrag.days) + 6 + 40, rowY(1));
  const launchPt = winPoint(dayX(14) + 120, rowY(5));
  const dCam = camera(t, [
    focus(FW / 2, FH / 2, 1, D0 + 20),
    focus(winPoint(dayX(5.5), 0).x, winPoint(0, rowY(2)).y, 1.55, D0 + 36),
    focus(winPoint(dayX(7), 0).x, winPoint(0, rowY(2)).y, 1.55, rel + 4),
    focus(launchPt.x, launchPt.y - 60, 1.6, rel + 34, EASE.arrive),
    focus(launchPt.x, launchPt.y - 60, 1.6, rel + 46),
    focus(FW / 2, FH / 2, 1, rel + 64, EASE.arrive),
  ]);

  // ── PROOF
  const P0 = b(24);
  const proofIn = cutTheCurve(t, P0, { dx: -240 });
  const claims = ["Dependencies, respected.", "Owners, notified.", "Launch date, honest."];
  const claimAt = [P0 + 6, P0 + 38, P0 + 70];
  const claimL = layoutStack(
    claims.map((c, i) => ({ text: c, font: DISPLAY, maxSize: 76, lineHeight: 1.05, gap: i ? GAP.group : undefined })),
    { cy: FH / 2, maxWidth: 800 },
  );
  const cardIdx = t < claimAt[1] ? 0 : t < claimAt[2] ? 1 : 2;
  const cardCut = cardIdx === 0 ? null : cutTheCurve(t, claimAt[cardIdx], { dx: 0, dy: -150, exitDur: 8, enterDur: 13 });
  const cardNext = cardIdx < 2 ? cutTheCurve(t, claimAt[cardIdx + 1], { dx: 0, dy: -150, exitDur: 8, enterDur: 13 }) : null;
  const cardY = cardNext && cardNext.side === "out" && t >= claimAt[cardIdx + 1] - 8 ? cardNext.y : cardCut && cardCut.side === "in" ? cardCut.y : 0;
  const cardOp = cardNext && cardNext.side === "out" && t >= claimAt[cardIdx + 1] - 8 ? cardNext.opacity : cardCut && cardCut.side === "in" ? cardCut.opacity : 1;

  // ── END
  const E0 = b(32);
  const endIn = zoomThrough(t, E0, { pull: true, enterDur: 18 });
  const endL = layoutStack(
    [
      { block: { w: 96, h: 96 } },
      { text: "Move one task.", font: DISPLAY, maxSize: 104, lineHeight: 1, gap: GAP.group },
      { text: "The plan follows.", font: DISPLAY, maxSize: 104, lineHeight: 1, gap: GAP.line },
      { block: { w: 460, h: 76 }, gap: GAP.group },
    ],
    { cy: FH / 2, maxWidth: 1400 },
  );
  const abs = (p: StackPlaced, extra: React.CSSProperties = {}): React.CSSProperties => ({ position: "absolute", top: p.top, left: 0, right: 0, textAlign: "center", fontSize: p.size, lineHeight: p.lineHeight, ...extra });

  return (
    <AbsoluteFill style={{ background: T.canvas, overflow: "hidden" }}>
      {/* ───── PROBLEM */}
      {inProblem ? (
        <AbsoluteFill>
          <Cam cam={pCam} origin="0 0" style={{ transformOrigin: "960px 540px" }}>
            <div style={{ position: "absolute", left: WX, top: WY }}>
              <Gantt s={{ offsets: [0, pDrag.days, 0, 0, 0, 0], lift: [0, pDrag.lift], conflict: pConflict, conflictBadge: ramp(t, 48, 6), ghost: pDrag.ghost !== null ? { task: 1, days: pDrag.ghost } : null }} />
            </div>
            {t < 44 ? <Cursor x={bar2.x} y={bar2.y} press={pDrag.press} /> : null}
          </Cam>
          {/* scrim + copy, lower left, out of the UI's way */}
          <AbsoluteFill style={{ background: `linear-gradient(0deg, rgba(14,15,18,0.92) 0%, rgba(14,15,18,0.6) 30%, transparent 55%)`, opacity: ramp(t, 16, 10) }} />
          {(() => {
            const L = layoutStack(
              [
                { text: "One task slips.", font: DISPLAY, maxSize: 84, lineHeight: 1 },
                { text: "Everything breaks.", font: DISPLAY, maxSize: 84, lineHeight: 1, gap: GAP.line },
              ],
              { cy: 870, maxWidth: 1000 },
            );
            const a = blurIn(t, 20, 6, 10);
            const c = blurIn(t, 52, 6, 10);
            return (
              <>
                <div style={{ ...abs(L[0]), textAlign: "left", left: 120, ...{ fontFamily: FONT.display, fontWeight: 700, letterSpacing: "-0.03em", color: T.text }, filter: a.filter, opacity: a.opacity }}>One task slips.</div>
                <div style={{ ...abs(L[1]), textAlign: "left", left: 120, ...{ fontFamily: FONT.display, fontWeight: 700, letterSpacing: "-0.03em", color: T.red }, filter: c.filter, opacity: c.opacity }}>Everything breaks.</div>
              </>
            );
          })()}
          {/* worried messages, right side */}
          <div style={{ position: "absolute", right: 110, top: 700, display: "flex", flexDirection: "column", gap: 16, alignItems: "flex-end" }}>
            {(() => {
              const w = waterfall(t, 58, ["normal", "normal"], { gap: 8 });
              return [
                ["NP", "Is launch still the 14th?"],
                ["RS", "Who moved design review?"],
              ].map(([who, msg], i) => (
                <div key={msg} style={{ visibility: w[i].visible ? "visible" : "hidden", transform: `translateY(${w[i].y * 0.5}px)`, display: "flex", alignItems: "center", gap: 14, background: T.panel, border: `1px solid ${T.line}`, borderRadius: 18, padding: "14px 20px" }}>
                  <Avatar initials={who} size={36} />
                  <div style={{ color: T.text, fontSize: 28, fontFamily: FONT.sans }}>{msg}</div>
                </div>
              ));
            })()}
          </div>
          <AbsoluteFill style={{ background: "#000", opacity: dip(t, b(6), 3, 0.5) }} />
        </AbsoluteFill>
      ) : null}

      {/* ───── REVEAL */}
      {inReveal ? (
        <AbsoluteFill style={{ transform: `scale(${revealOut.side === "out" ? revealOut.scale : 1})`, filter: revealOut.side === "out" && revealOut.blur > 0.1 ? `blur(${revealOut.blur}px)` : undefined }}>
          {rings.map((p, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                left: FW / 2 - 1100 * p,
                top: FH / 2 - 1100 * p,
                width: 2200 * p,
                height: 2200 * p,
                borderRadius: "50%",
                border: `${3 - i * 0.6}px solid ${T.accent}`,
                opacity: (1 - p) * 0.9,
              }}
            />
          ))}
          {t < b(6) + 8 ? <Cursor x={FW / 2} y={FH / 2} press={1 - ramp(t, b(6) + 2, 4)} /> : null}
          {(() => {
            const L = layoutStack(
              [
                { text: "Ripple", font: DISPLAY, maxSize: 230, lineHeight: 0.95 },
                { text: "Move one task. The plan follows.", font: { family: FONT.sans, weight: 500 }, maxSize: 44, lineHeight: 1.2, gap: GAP.label },
                { text: "NEW IN TESSEL", font: MONO, maxSize: 26, lineHeight: 1.2, gap: GAP.group },
              ],
              { cy: FH / 2, maxWidth: 1400 },
            );
            const sub = blurIn(t, b(6) + 30, 6, 8);
            return (
              <>
                <div style={{ ...abs(L[0]), display: "flex", justifyContent: "center", fontFamily: FONT.display, fontWeight: 700, letterSpacing: "-0.03em", color: T.text }}>
                  {letters("Ripple").map((ch, i) => {
                    const s = blurIn(t, b(6) + 8 + i * 1.5, 6, 12);
                    return (
                      <span key={i} style={{ filter: s.filter, opacity: s.opacity }}>
                        {ch}
                      </span>
                    );
                  })}
                </div>
                <div style={{ ...abs(L[1]), fontFamily: FONT.sans, fontWeight: 500, color: T.muted, filter: sub.filter, opacity: sub.opacity }}>Move one task. The plan follows.</div>
                <div style={{ ...abs(L[2]), display: "flex", justifyContent: "center", alignItems: "center", gap: 14, fontFamily: FONT.mono, fontWeight: 500, letterSpacing: "0.06em", color: T.text, opacity: inkUp(t, b(6) + 44) }}>
                  <LogoMark size={L[2].size * 0.9} /> NEW IN TESSEL
                </div>
              </>
            );
          })()}
        </AbsoluteFill>
      ) : null}

      {/* ───── DEMO */}
      {inDemo ? (
        <AbsoluteFill style={{ transform: `scale(${demoIn.scale})`, filter: demoIn.blur > 0.1 ? `blur(${demoIn.blur}px)` : undefined, opacity: demoIn.opacity }}>
          <Cam cam={dCam} origin="0 0" style={{ transformOrigin: "960px 540px" }}>
            <div style={{ position: "absolute", left: WX, top: WY }}>
              <Gantt
                s={{
                  offsets,
                  lift: [0, dDrag.lift],
                  ghost: dDrag.ghost !== null ? { task: 1, days: dDrag.ghost } : null,
                  lit,
                  pulse,
                  toast,
                  launchLabel: t >= rollAt - 2 ? <DateRoll t={t} at={rollAt} /> : undefined,
                }}
              />
            </div>
            {t >= D0 + 18 && t < rel + 8 ? <Cursor x={dBar.x} y={dBar.y} press={dDrag.press} /> : null}
          </Cam>
        </AbsoluteFill>
      ) : null}

      {/* ───── PROOF */}
      {inProof ? (
        <AbsoluteFill style={{ transform: `translateX(${proofIn.side === "in" ? proofIn.x : 0}px)`, opacity: proofIn.side === "in" ? proofIn.opacity : 1 }}>
          {claims.map((c, i) => {
            const on = inkUp(t, claimAt[i], 5);
            const past = i < cardIdx ? 0.38 : 1;
            return (
              <div
                key={c}
                style={{
                  ...abs(claimL[i]),
                  left: 140,
                  right: "auto",
                  textAlign: "left",
                  fontFamily: FONT.display,
                  fontWeight: 700,
                  letterSpacing: "-0.03em",
                  color: i === cardIdx ? T.text : T.muted,
                  opacity: t >= claimAt[i] ? on * past + (1 - on) * 0.15 : 0.15,
                }}
              >
                {c}
              </div>
            );
          })}
          <div style={{ position: "absolute", left: 1060, top: 300, width: 720, height: 480, transform: `translateY(${cardY}px)`, opacity: cardOp }}>
            <ProofCard idx={cardIdx} t={t} at={claimAt[cardIdx]} />
          </div>
        </AbsoluteFill>
      ) : null}

      {/* ───── END */}
      {inEnd ? (
        <AbsoluteFill style={{ transform: `scale(${endIn.scale})`, filter: endIn.blur > 0.1 ? `blur(${endIn.blur}px)` : undefined, opacity: endIn.opacity }}>
          <div style={{ position: "absolute", top: endL[0].inkTop, left: FW / 2 - 48 }}>
            <LogoMark size={96} />
          </div>
          {["Move one task.", "The plan follows."].map((line, i) => {
            const s = blurIn(t, E0 + 8 + i * 8, 6, 10);
            return (
              <div key={line} style={{ ...abs(endL[1 + i]), fontFamily: FONT.display, fontWeight: 700, letterSpacing: "-0.03em", color: i === 1 ? T.accent : T.text, filter: s.filter, opacity: s.opacity }}>
                {line}
              </div>
            );
          })}
          <div style={{ position: "absolute", top: endL[3].inkTop, height: 76, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 28, opacity: inkUp(t, E0 + 28, 6) }}>
            <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, color: T.canvas, background: T.text, borderRadius: 14, padding: "20px 34px" }}>Try Tessel free</div>
            <div style={{ fontFamily: FONT.mono, fontSize: 24, letterSpacing: "0.06em", color: T.muted }}>RIPPLE IS LIVE ON EVERY PLAN</div>
          </div>
        </AbsoluteFill>
      ) : null}

      <Grain opacity={0.06} />
      {muted ? null : <Audio src={staticFile("showcase/tessel/soundtrack.wav")} />}
    </AbsoluteFill>
  );
};

/** Right-hand proof cards: a UI fragment for each claim. */
const ProofCard: React.FC<{ idx: number; t: number; at: number }> = ({ idx, t, at }) => {
  const card: React.CSSProperties = { position: "absolute", inset: 0, borderRadius: 24, background: T.window, boxShadow: "0 0 0 1px rgba(255,255,255,0.06), 0 40px 100px rgba(0,0,0,0.5)", padding: 44, fontFamily: FONT.sans, overflow: "hidden" };
  if (idx === 0) {
    const p = ramp(t, at + 4, 16, EASE.travel);
    const bars = [
      { x: 0, w: 200, c: T.design, label: "Design review" },
      { x: 240, w: 300, c: T.eng, label: "Build checkout" },
      { x: 400, w: 180, c: T.eng, label: "QA pass" },
    ];
    return (
      <div style={card}>
        <div style={{ fontFamily: FONT.mono, fontSize: 18, letterSpacing: "0.06em", color: T.muted }}>DEPENDS ON</div>
        <svg style={{ position: "absolute", left: 44, top: 120 }} width={640} height={320}>
          <path d="M 200 40 C 240 40, 200 150, 240 150" fill="none" stroke={T.accent} strokeWidth={4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
          <path d="M 540 150 C 580 150, 360 260, 400 260" fill="none" stroke={T.accent} strokeWidth={4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(t, at + 12, 16, EASE.travel)} />
        </svg>
        {bars.map((bar, i) => (
          <div key={i} style={{ position: "absolute", left: 44 + bar.x, top: 140 + i * 110, width: bar.w, height: 48, borderRadius: 12, background: bar.c, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 18, fontWeight: 600, color: "rgba(0,0,0,0.72)" }}>
            {bar.label}
          </div>
        ))}
      </div>
    );
  }
  if (idx === 1) {
    return (
      <div style={card}>
        <div style={{ fontFamily: FONT.mono, fontSize: 18, letterSpacing: "0.06em", color: T.muted }}>NOTIFICATIONS</div>
        {[
          ["LT", "Your QA pass now starts Mar 15.", "Moved by JK · Design review +3d"],
          ["NP", "Launch email now sends Mar 15.", "Moved by JK · Design review +3d"],
        ].map(([who, msg, sub], i) => {
          const w = waterfall(t, at + 4, ["normal", "normal"], { gap: 6 })[i];
          return (
            <div key={msg} style={{ marginTop: i ? 20 : 34, display: "flex", gap: 18, alignItems: "flex-start", padding: 24, borderRadius: 18, background: T.panel, border: `1px solid ${T.line}`, visibility: w.visible ? "visible" : "hidden", transform: `translateY(${w.y * 0.5}px)` }}>
              <Avatar initials={who} size={46} />
              <div>
                <div style={{ fontSize: 28, color: T.text, fontWeight: 500 }}>{msg}</div>
                <div style={{ fontSize: 20, color: T.muted, marginTop: 8 }}>{sub}</div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div style={{ ...card, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 30 }}>
      <div style={{ fontFamily: FONT.mono, fontSize: 18, letterSpacing: "0.06em", color: T.muted }}>LAUNCH</div>
      <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 120, letterSpacing: "-0.03em", color: T.text, lineHeight: 1 }}>Mar 17</div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, color: T.green, background: "rgba(61,220,151,0.12)", borderRadius: 999, padding: "12px 22px", fontSize: 24, fontWeight: 600, opacity: inkUp(t, at + 10, 5) }}>
        ✓ On track, with every dependency
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────── announcement card (4:5)

export const TesselCard: React.FC = () => {
  const L = layoutStack(
    [
      { text: "Move one task.", font: DISPLAY, maxSize: 96, lineHeight: 1 },
      { text: "The plan follows.", font: DISPLAY, maxSize: 96, lineHeight: 1, gap: GAP.line },
    ],
    { cy: 250, maxWidth: 940 },
  );
  const scale = 0.8;
  const shiftX = 420; // crop to the part of the plan that moved
  const offsets = [0, 3, 3, 3, 3, 3];
  return (
    <AbsoluteFill style={{ background: T.canvas, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 70, top: 70, display: "flex", alignItems: "center", gap: 14, fontFamily: FONT.mono, fontSize: 24, letterSpacing: "0.06em", color: T.text }}>
        <LogoMark size={30} /> NEW IN TESSEL: RIPPLE
      </div>
      {["Move one task.", "The plan follows."].map((line, i) => (
        <div key={line} style={{ position: "absolute", left: 70, top: L[i].top, fontSize: L[i].size, lineHeight: L[i].lineHeight, fontFamily: FONT.display, fontWeight: 700, letterSpacing: "-0.03em", color: i ? T.accent : T.text }}>
          {line}
        </div>
      ))}
      {/* the whole plan after the ripple: every dependent bar moved, launch on the new date */}
      <div style={{ position: "absolute", left: 70, top: 440, width: 940, height: WIN_H * scale, borderRadius: 18, overflow: "hidden" }}>
       <div style={{ position: "absolute", left: -shiftX * scale, top: 0, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <Gantt s={{ offsets, lit: CONNS.map((_, i) => (i === 0 ? 0 : 1)), toast: 1, launchLabel: <span>Launch · Mar <span style={{ color: T.accent }}>17</span></span> }} />
       </div>
      </div>
      <div style={{ position: "absolute", left: 70, right: 70, bottom: 64, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontFamily: FONT.sans, fontSize: 28, color: T.muted }}>Live on every plan today.</div>
        <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 26, color: T.canvas, background: T.text, borderRadius: 12, padding: "16px 28px" }}>Try it free</div>
      </div>
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};
