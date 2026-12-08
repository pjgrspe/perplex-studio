// PERPLEX Studio Product Hunt hero film: atmospheric trap, 150 BPM (half-time feel), C minor. Real CC0 samples.
// The same family as the approved launch Reel (example-trap.mjs), in its own key, so it doesn't sound like the Reel.
// Bar = 4 beats = 1.6 s. 30 bars = 120 beats = 48 s. Every section starts on a bar line and lasts 2 or 4 bars.
//   0-8    hook (2 bars): felt piano through a closed door, a low cello. No drums.
//   8-24   the questions (4 bars): soft voices join, a kick on each bar line. Still low-key.
//   24-40  the picker (4 bars): light drums come in; 32-40 the build, a snare roll that doubles; 39.5 the gap
//   40     DROP on the Lock click: impact, sub, "hey", kick and 808 together on beat 1
//   40-56  the time-lapse (4 bars): steady groove, no chops under the narration
//   56-64  the critic (2 bars): bells join; 63.5 the breath (a half-beat gap)
//   64-80  the result (4 bars): the groove returns without the vocal chop while the narrator speaks
//   80     DROP 2 on the range montage, full energy until 104 (96 adds the music box)
//   104    HIT on the end card: Cm | Ab, then 112 the button: a C minor chord that rings to the last frame
// No noise effects anywhere (no vinyl, no scratches, no stops, no whooshes): every sound is an instrument or a voice.
export const bpm = 150;
export const durationSec = 48;
export const drive = 1.08;
export const end = { beat: 112 };
export const downbeat = 0;
export const sections = [
  { at: 0, name: "hook" }, { at: 8, name: "questions" }, { at: 24, name: "picker" }, { at: 32, name: "build-up" },
  { at: 40, name: "drop: lock" }, { at: 56, name: "critic" }, { at: 64, name: "result" }, { at: 80, name: "drop 2: range" },
  { at: 96, name: "range peak" }, { at: 104, name: "hit: end card" }, { at: 112, name: "button" },
];

const C4 = 60;
export const tracks = {
  kick: { sample: "kick", gain: 0.9, lowpass: 4500 },
  b808: { sample: "808long", gain: 0.5, choke: "808", lowpass: 240, fade: 0.08 },
  snare: { sample: "snare2", gain: 0.3, send: 0.55, lowpass: 6500 },
  clap: { sample: "clap", gain: 0.28, pan: 0.05, send: 0.6 },
  hat: { sample: "hat", gain: 0.12, pan: 0.2, lowpass: 7500 },
  ohat: { sample: "ohat", gain: 0.22, pan: -0.2, choke: "oh", send: 0.3, lowpass: 7000 },
  femaah: { sample: "femaah", gain: 0.2, pan: -0.25, send: 0.8, lowpass: 3000, attack: 0.25, fade: 0.5 },
  choirah: { sample: "choirah", gain: 0.19, pan: 0.25, send: 0.8, lowpass: 2600, attack: 0.25, fade: 0.5 },
  uuh: { sample: "uuh", gain: 0.18, pan: 0, send: 0.8, lowpass: 2800, attack: 0.3, fade: 0.5 },
  laa: { sample: "laa", gain: 0.28, send: 0.55, lowpass: 5000, fade: 0.06 },
  metal: { sample: "metal", gain: 0.2, send: 0.75, pan: 0.15, lowpass: 5000 },
  musicbox: { sample: "musicbox", gain: 0.26, send: 0.85, pan: -0.15, lowpass: 4500 },
  piano: { sample: "piano", gain: 0.36, send: 0.6, lowpass: 3200, fade: 0.5 },
  cello: { sample: "celloG2", gain: 0.32, send: 0.4, lowpass: 1400, attack: 0.4, fade: 0.8 },
  violin: { sample: "violin", gain: 0.13, send: 0.8, attack: 0.6, fade: 1.2, lowpass: 5000 },
  impact: { sample: "impact", gain: 0.42, align: "hit" },
  sub: { sample: "subdrop", gain: 0.4, align: "hit" },
  revcrash: { sample: "revcrash", gain: 0.5 },
  hey: { sample: "hey", gain: 0.2, send: 0.6, align: "hit" },
};

const ev = [];
// each tuned part has a home note; `semi` below is counted from it
const HOME = { femaah: C4, choirah: C4, uuh: C4 + 12, laa: C4, metal: C4, musicbox: C4 + 12, piano: C4, violin: C4 + 12, cello: C4 - 24, b808: C4 - 24 };
const addRaw = (beat, track, o = {}) => {
  const { semi, ...rest } = o;
  ev.push(HOME[track] != null ? { beat, track, note: HOME[track] + (semi ?? 0), ...rest } : { beat, track, semi, ...rest });
};

// Cm | Ab | Fm | G, one chord per bar
const CH = [
  { bass: 0, pad: [0, 3, 7], chop: 7, bell: [0, 3, 7, 10] },
  { bass: -4, pad: [0, 3, 8], chop: 3, bell: [0, 3, 8, 7] },
  { bass: -7, pad: [0, 5, 8], chop: 5, bell: [5, 3, 0, -2] },
  { bass: -5, pad: [-1, 2, 7], chop: -1, bell: [-1, 2, 7, 11] },
];
const chord = (beat) => CH[((Math.floor(beat / 4) % 4) + 4) % 4];
const add = addRaw;
const pad = (beat, c, len = 4, gain = 1, lowpass, A = add) => {
  A(beat, "femaah", { semi: c.pad[0], len, gain, lowpass });
  A(beat, "choirah", { semi: c.pad[1], len, gain, lowpass });
  A(beat, "uuh", { semi: c.pad[2] - 12, len, gain, lowpass });
};
// the piano: a broken chord per bar in eighths, the same shape every time (a composed motif, not random notes)
const ARP = [0, 7, 12, 15, 12, 7, 3, 7];
const piano = (from, to, o = {}) => {
  for (let bar = from; bar < to; bar += 4) {
    const c = chord(bar);
    const n = o.cutLast && bar + 4 >= to ? 7 : 8;
    for (let i = 0; i < n; i++) add(bar + i * 0.5, "piano", { semi: c.bass + ARP[i], len: 0.9, gain: i === 0 ? 1 : 0.7, lowpass: o.lowpass });
  }
};
const MOTIF = [0, 3, 7, 3, 0, 3, 7, 3]; // the music box: C6 Eb6 G6, never higher
const box = (from, beats, o = {}) => { for (let i = 0; i < beats; i++) add(from + i, "musicbox", { semi: MOTIF[i % 8], ...o }); };
const drop = (beat, big = 1) => { add(beat, "impact", { gain: 0.9 * big }); add(beat, "sub", { gain: 0.8 * big }); };

// ── 0-8 hook: the piano behind a door, a low cello. 8-24 the questions: voices join, a kick on each bar line.
add(0, "cello", { semi: 0, len: 7.8 });
piano(0, 24, { lowpass: 1500 });
pad(4, CH[1], 4, 0.45, 1100);
for (let bar = 8; bar < 24; bar += 4) {
  pad(bar, chord(bar), 4, 0.6, 1500);
  add(bar, "kick", { gain: 0.5 });
  add(bar, "cello", { semi: chord(bar).bass, len: 3.8, gain: 0.7 });
}

// ── 24-40 the picker. 24-32 light drums under the open piano; 32-40 the build, the gap at 39.5.
piano(24, 40, { lowpass: 2600, cutLast: true });
for (let bar = 24; bar < 40; bar += 4) {
  const c = chord(bar);
  add(bar, "kick", { gain: 0.7 });
  add(bar + 2, "snare", { gain: bar < 32 ? 0.5 : 0.7 });
  const top = bar === 36 ? 3.5 : 4;
  for (let s = 0; s < top; s += bar < 32 ? 1 : 0.5) add(bar + s, "hat", { gain: s % 1 === 0 ? 0.8 : 0.5 });
  pad(bar, c, bar === 36 ? 3.5 : 4, 0.75, 2000);
}
add(30, "metal", { semi: 7, gain: 0.7 }); // the Harbour Dusk card is chosen
// the roll that doubles into the gap, kicks on the quarters
for (const [from, step] of [[36, 1], [37, 0.5], [38, 0.25], [39, 0.125]]) for (let x = from; x < from + 1 && x < 39.5; x += step) add(x, "snare", { gain: 0.16 + (x - 36) * 0.06 });
for (const x of [38, 38.5, 39]) add(x, "kick", { gain: 0.5 });
add(40 - 3.0 / 0.4, "revcrash");

// ── the groove. level 1 = drums, 808, voices (+ chop unless the narrator is talking). level 2 adds bells and rolls. level 3 adds the music box.
const groove = (from, to, level, o = {}) => {
  for (let bar = from; bar < to; bar += 4) {
    const c = chord(bar);
    const n = Math.round((bar - from) / 4);
    const last = bar + 4 >= to;
    const cut = last && o.gapAtEnd;
    const chop = !(o.quiet && bar >= o.quiet[0] && bar < o.quiet[1]);
    // under the narrator the whole groove plays softer (about -4.4 dB), so the voice sits well clear of it
    const g = chop ? 1 : 0.6;
    const add = (beat, track, e = {}) => addRaw(beat, track, { ...e, gain: (e.gain ?? 1) * g });
    add(bar, "kick");
    add(bar + 2.5, "kick", { gain: 0.8 });
    if (level >= 3 && n % 2 === 1) add(bar + 3.25, "kick", { gain: 0.6 });
    add(bar + 2, "snare"); add(bar + 2, "clap");
    const roll = level >= 2 && n % 2 === 1;
    for (let s = 0; s < 4; s += 0.5) {
      if ((roll && s >= 3) || (cut && s >= 3.5)) continue;
      add(bar + s, "hat", { gain: s % 1 === 0 ? 1 : 0.6 });
    }
    if (roll && !cut) for (let r = 0; r < 6; r++) add(bar + 3 + r / 6, "hat", { gain: 0.4 + r * 0.07 });
    if (roll && cut) for (let r = 0; r < 3; r++) add(bar + 3 + r / 6, "hat", { gain: 0.45 + r * 0.07 });
    if (level >= 2 && n % 2 === 0) add(bar + 3.5, "ohat");
    add(bar, "b808", { semi: c.bass, len: 2.5 });
    add(bar + 2.5, "b808", { semi: c.bass, gain: 0.85, len: cut ? 1 : 1.5 });
    pad(bar, c, cut ? 3.5 : 4, chop ? 1 : 0.7, undefined, add);
    if (chop) {
      add(bar + 0.5, "laa", { semi: c.chop, len: 0.7 });
      add(bar + 1.5, "laa", { semi: c.chop - 2, len: 0.45, gain: 0.8 });
      if (n % 2 === 1 && !cut) add(bar + 3, "laa", { semi: c.chop + 3, len: 0.5, gain: 0.85 });
    }
    if (level >= 2 && n % 2 === 0) c.bell.forEach((s, i) => add(bar + [0, 1.5, 2, 3][i], "metal", { semi: s }));
    if (level >= 3 && n % 2 === 1) box(bar, cut ? 3 : 4, { gain: 0.7 });
  }
};

// ── 40 DROP: the Lock click
drop(40); add(40, "hey", { gain: 0.75 });
groove(40, 56, 1, { quiet: [40, 52] });
// ── 56-64 the critic: bells join; the breath at 63.5
groove(56, 64, 2, { gapAtEnd: true });
// ── 64-80 the result: a soft landing, the chop stays out while the narrator speaks; 79.5 the gap
add(64, "impact", { gain: 0.35 });
groove(64, 80, 2, { quiet: [64, 72], gapAtEnd: true });
// ── 80 DROP 2: the range, full energy; 96 the music box joins
drop(80, 1.05); add(80, "hey", { gain: 0.7 });
groove(80, 96, 2, { quiet: [80, 92] });
groove(96, 104, 3, { gapAtEnd: true });

// ── 104 HIT: the end card. Cm | Ab, then the button resolves on C minor and rings out.
drop(104, 1.05);
[CH[0], CH[1]].forEach((c, k) => {
  const bar = 104 + k * 4;
  const g = k === 0 ? 0.6 : 1; // "Free. For everyone." sits on the first bar
  const add = (beat, track, e = {}) => addRaw(beat, track, { ...e, gain: (e.gain ?? 1) * g });
  add(bar, "kick");
  add(bar, "b808", { semi: c.bass, len: 3.9 });
  add(bar + 2, "snare", { gain: 0.7 }); add(bar + 2, "clap", { gain: 0.7 });
  for (let s = 0; s < 4; s += 1) add(bar + s, "hat", { gain: 0.6 });
  pad(bar, c, 4, 0.8, undefined, add);
  c.bell.forEach((s, i) => add(bar + [0, 1.5, 2, 3][i], "metal", { semi: s, gain: 0.8 }));
});
add(104, "violin", { semi: 0, len: 8 });
add(112, "kick", { gain: 0.8 }); add(112, "b808", { semi: 0, len: 7.5 });
pad(112, CH[0], 8, 1.1);
add(112, "cello", { semi: 0, len: 8 });
add(112, "violin", { semi: 7, len: 8 });
[0, 7, 12].forEach((s, i) => add(112 + i * 0.5, "piano", { semi: s, len: 7, gain: 0.9, lowpass: 4000 }));
[0, 3, 7].forEach((s, i) => add(112 + i * 0.5, "musicbox", { semi: s, gain: 0.8 }));
add(112, "metal", { semi: 0 });

export const events = ev;
