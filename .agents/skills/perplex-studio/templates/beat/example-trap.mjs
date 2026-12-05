// Example score (the PERPLEX launch Reel): atmospheric trap with soul chops, 150 BPM (half-time feel), A minor. Real CC0 samples.
// Built on the bar grid (bar = 4 beats). Every section starts on a bar line and lasts 2, 4 or 8 bars, and every
// drop is set up the same way trap does it: take everything out for the last half beat (the gap), then land on beat 1.
//   0-8 intro (2 bars) | 8 DROP 1 | 8-40 groove, 8 bars (bars 5-8 add bells and rolls) | 40-56 peak, 4 bars
//   56-64 break (Ferro): drums and 808 out, 60-64 build | 64 DROP 2 | 64-80 peak | 80-84 build | 84 HIT | 84-96 outro | 96 button
export const bpm = 150;
export const durationSec = 40.4;
export const drive = 1.1;
export const end = { beat: 96 };
export const downbeat = 0;
// the structure: `check` fails if any of these starts mid-bar
export const sections = [
  { at: 0, name: "intro" }, { at: 8, name: "drop 1" }, { at: 24, name: "groove + bells" }, { at: 40, name: "peak" },
  { at: 56, name: "break" }, { at: 60, name: "build" }, { at: 64, name: "drop 2" }, { at: 80, name: "build" },
  { at: 84, name: "hit + outro" }, { at: 96, name: "button" },
];

// pitch: tuned samples take `note` (a name or MIDI number); the engine knows each recording's pitch.
const A4 = 69; // semitone offsets below are counted from A4 (from A1 for the 808)
const A1 = 33;
export const tracks = {
  kick: { sample: "kick", gain: 0.9, lowpass: 4500 },
  b808: { sample: "808long", gain: 0.5, choke: "808", lowpass: 240, fade: 0.08 },
  snare: { sample: "snare2", gain: 0.3, send: 0.55, lowpass: 6500 },
  clap: { sample: "clap", gain: 0.3, pan: 0.05, send: 0.6 },
  hat: { sample: "hat", gain: 0.13, pan: 0.2, lowpass: 7500 },
  ohat: { sample: "ohat", gain: 0.26, pan: -0.2, choke: "oh", send: 0.3, lowpass: 7000 },
  femaah: { sample: "femaah", gain: 0.22, pan: -0.25, send: 0.8, lowpass: 3200, attack: 0.25, fade: 0.5 },
  choirah: { sample: "choirah", gain: 0.2, pan: 0.25, send: 0.8, lowpass: 2600, attack: 0.25, fade: 0.5 },
  uuh: { sample: "uuh", gain: 0.2, pan: 0, send: 0.8, lowpass: 2800, attack: 0.3, fade: 0.5 },
  laa: { sample: "laa", gain: 0.3, send: 0.55, lowpass: 5000, fade: 0.06 },
  metal: { sample: "metal", gain: 0.22, send: 0.75, pan: 0.15, lowpass: 5000 },
  musicbox: { sample: "musicbox", gain: 0.3, send: 0.85, pan: -0.15, lowpass: 4500 },
  cello: { sample: "celloG2", gain: 0.34, send: 0.4, lowpass: 1400, attack: 0.4, fade: 0.8 },
  violin: { sample: "violin", gain: 0.15, send: 0.8, attack: 0.6, fade: 1.2, lowpass: 5000 },
  vinyl: { sample: "vinyldust", gain: 0.5 },
  impact: { sample: "impactlow", gain: 0.45 },
  sub: { sample: "subdrop", gain: 0.42, align: "hit" },
  riser: { sample: "riser", gain: 0.42 },
  riser2: { sample: "riser2", gain: 0.36 },
  revcrash: { sample: "revcrash", gain: 0.7 },
  whoosh: { sample: "whoosh", gain: 0.4 },
  pop: { sample: "pop", gain: 0.28 },
  typing: { sample: "typing", gain: 2.2 },
  stop: { sample: "vinylstop", gain: 0.45 },
  hey: { sample: "hey", gain: 0.22, send: 0.6, align: "hit" },
};

const ev = [];
// each tuned part has a home note; `semi` in the parts below is counted from it
const HOME = { femaah: A4, choirah: A4 - 12, uuh: A4, laa: A4, metal: A4, musicbox: A4, violin: A4, cello: A1, b808: A1 };
const add = (beat, track, o = {}) => {
  const { semi, ...rest } = o;
  ev.push(HOME[track] != null ? { beat, track, note: HOME[track] + (semi ?? 0), ...rest } : { beat, track, semi, ...rest });
};

// Am | F | Dm | E, one chord per bar from the drop. chop = the "laa" note, kept between G#4 and E5 (no chipmunk)
const CH = [
  { bass: 0, pad: [0, 3, 7], chop: 7, bell: [0, 3, 7, 10] },
  { bass: -4, pad: [0, 3, 8], chop: 3, bell: [0, 3, 8, 7] },
  { bass: -7, pad: [0, 5, 8], chop: 5, bell: [5, 3, 0, -2] },
  { bass: -5, pad: [-1, 2, 7], chop: -1, bell: [-1, 2, 7, 11] },
];
const chord = (beat) => CH[((Math.floor((beat - 8) / 4) % 4) + 4) % 4];
const pad = (beat, c, len = 4, gain = 1, lowpass) => {
  add(beat, "femaah", { semi: c.pad[0], len, gain, lowpass });
  add(beat, "choirah", { semi: c.pad[1], len, gain, lowpass });
  add(beat, "uuh", { semi: c.pad[2] - 12, len, gain, lowpass });
};
const MOTIF = [12, 15, 19, 15, 12, 15, 19, 15]; // the music box: A5 C6 E6, never higher
const box = (from, beats, o = {}) => { for (let i = 0; i < beats; i++) add(from + i, "musicbox", { semi: MOTIF[i % 8], ...o }); };

// ── 0-8 intro: the music box through a closed door, vinyl, a low cello, the phone typing. 7.5-8 the gap.
add(0, "vinyl", { len: 7.5, gain: 0.9 });
add(0, "cello", { semi: 0, len: 7.5 });
box(0, 7, { lowpass: 1500 });
pad(4, CH[0], 3.5, 0.55, 1200);
add(0.6, "typing", { len: 3.2 });
add(4, "pop"); add(7.2, "metal", { semi: 12, gain: 0.5 }); // Enter, then the agent's Done chime
add(8 - 3.0 / 0.4, "revcrash");
add(7.5, "hey", { gain: 0.8 });

// ── the groove. level 1 = drums, 808, voices, chop.  level 2 adds bells, open hats, rolls.  level 3 adds the music box.
const groove = (from, to, level, o = {}) => {
  for (let bar = from; bar < to; bar += 4) {
    const c = chord(bar);
    const n = Math.round((bar - from) / 4);
    const last = bar + 4 >= to;
    const cut = last && o.gapAtEnd; // last half beat goes silent before the next section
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
    if (!cut) add(bar + 2.5, "b808", { semi: c.bass, gain: 0.85, len: 1.5 });
    else add(bar + 2.5, "b808", { semi: c.bass, gain: 0.85, len: 1 });
    pad(bar, c, cut ? 3.5 : 4);
    add(bar + 0.5, "laa", { semi: c.chop, len: 0.7 });
    add(bar + 1.5, "laa", { semi: c.chop - 2, len: 0.45, gain: 0.8 });
    if (n % 2 === 1 && !cut) add(bar + 3, "laa", { semi: c.chop + 3, len: 0.5, gain: 0.85 });
    if (level >= 2 && n % 2 === 0) c.bell.forEach((s, i) => add(bar + [0, 1.5, 2, 3][i], "metal", { semi: s }));
    if (level >= 3 && n % 2 === 1) box(bar, cut ? 3 : 4, { gain: 0.7 });
  }
};
const drop = (beat, big = 1) => { add(beat, "impact", { gain: 0.9 * big }); add(beat, "sub", { gain: 0.8 * big }); };

drop(8);
groove(8, 24, 1);
groove(24, 40, 2);
add(40, "hey", { gain: 0.7 });
groove(40, 56, 3, { gapAtEnd: true });

// ── 56-64 the break: no drums, no 808. The voices behind a wall, the music box and the bells in the open.
add(56, "impact", { gain: 0.35 });
pad(56, CH[0], 4, 0.9, 900); pad(60, CH[1], 3.5, 0.9, 1400);
box(56, 7);
CH[0].bell.forEach((s, i) => add(56 + [0, 1.5, 2, 3][i], "metal", { semi: s, gain: 0.8 }));
// 60-64 the build: a snare roll that doubles each beat, a riser, kicks on the quarters; 63.5 the gap
for (const [from, step] of [[60, 1], [61, 0.5], [62, 0.25], [63, 0.125]]) for (let x = from; x < from + 1 && x < 63.5; x += step) add(x, "snare", { gain: 0.18 + (x - 60) * 0.07 });
for (const x of [62, 62.5, 63]) add(x, "kick", { gain: 0.5 });
add(64 - 2.0 / 0.4, "riser2");

// ── 64 DROP 2, the peak, until the pull. 80-84 the second build, 83.5 dead stop, 84 the hit.
drop(64, 1.1);
add(64, "hey", { gain: 0.7 });
groove(64, 80, 3);
add(80, "b808", { semi: 0, len: 3.5 });
pad(80, CH[0], 3.5, 1.3);
add(80, "violin", { semi: 0, len: 3.6 });
for (let i = 0; i < 12; i++) { const x = 80 + (i < 4 ? i * 0.5 : i < 8 ? 2 + (i - 4) * 0.25 : 3 + (i - 8) * 0.125); if (x < 83.5) add(x, "snare", { gain: 0.2 + i * 0.03 }); }
add(84 - 3.0 / 0.4, "riser", { gain: 0.8 });
add(83.05, "stop", { len: 0.45 });

// ── 84 HIT and the outro under the end card: Am | F | E, then the button resolves home to Am at 96
drop(84, 1.1); add(84, "hey");
[CH[0], CH[1], CH[3]].forEach((c, k) => {
  const bar = 84 + k * 4;
  add(bar, "kick");
  add(bar, "b808", { semi: c.bass, len: 3.9 });
  add(bar + 2, "snare", { gain: 0.8 }); add(bar + 2, "clap", { gain: 0.8 });
  for (let s = 0; s < 4; s += 1) add(bar + s, "hat", { gain: 0.7 });
  pad(bar, c, 4);
  c.bell.forEach((s, i) => add(bar + [0, 1.5, 2, 3][i], "metal", { semi: s }));
  add(bar + 0.5, "laa", { semi: c.chop, len: 0.7 });
});
add(84, "violin", { semi: 0, len: 12 });
add(96, "kick"); add(96, "b808", { semi: 0, len: 4.4 });
pad(96, CH[0], 4.4, 1.1);
[0, 7, 12].forEach((s, i) => add(96 + i * 0.5, "musicbox", { semi: s }));
add(96, "metal", { semi: 0 });

// sends and whips (picture seams)
for (const s of [16, 24, 32, 40, 48, 56, 64]) add(s - 0.33, "pop");
for (const w of [24, 48, 68]) add(w - 0.45, "whoosh");

export const events = ev;
