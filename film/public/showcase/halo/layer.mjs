// Real drums layered under the original Halo synth score (audio-cues.json): only where the original grooves, nothing new added.
// docs/gallery/build.mjs mixes this layer in at -6 dB and glues the two with a gentle compressor.
export const bpm = 100;
export const durationSec = 14.4;
export const drive = 1.0;
export const sections = [{ at: 0, name: "tuning" }, { at: 4, name: "pitch" }, { at: 8, name: "groove" }, { at: 16, name: "hero" }, { at: 20, name: "end card" }];
export const tracks = {
  kick: { sample: "kick2", gain: 0.9, lowpass: 6000 },
  clap: { sample: "clap", gain: 0.4, send: 0.25, align: "hit" },
  hat: { sample: "hat2", gain: 0.16, pan: 0.15 },
  ohat: { sample: "ohat", gain: 0.18, pan: -0.15, choke: "oh" },
};
const ev = [];
const add = (beat, track, o = {}) => ev.push({ beat, track, ...o });
const bar = (b, full) => {
  for (let k = 0; k < 4; k++) add(b + k, "kick", { gain: full ? 1 : 0.6 });
  if (full) { add(b + 1, "clap"); add(b + 3, "clap"); }
  for (let k = 0; k < 4; k++) add(b + k + 0.5, full ? "ohat" : "hat");
  if (full) for (let k = 0; k < 4; k++) add(b + k, "hat", { gain: 0.6 });
};
bar(4, false); // pitch: light, under the words (stops before the 7.5 silence)
bar(8, true); bar(12, true); // the hit and the specs: full
bar(20, false); // end card, light
export const events = ev.filter((e) => !(e.beat >= 7.5 && e.beat < 8) && e.beat < 22);
