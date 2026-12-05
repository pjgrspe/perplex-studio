// PERPLEX Render runtime: tests for the pure math (interpolate, Easing, spring, interpolateColors) and the audio mixer.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Easing, interpolate, interpolateColors, measureSpring, spring } from "./runtime/math.mjs";
import { mixAudio, readWav, writeWav } from "./mix.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test("interpolate: inside the range is piecewise linear", () => {
  close(interpolate(5, [0, 10], [0, 100]), 50);
  close(interpolate(15, [0, 10, 20], [0, 100, 0]), 50);
  close(interpolate(2.5, [0, 10], [100, 0]), 75);
});

test("interpolate: extrapolation modes", () => {
  // extend is the default: the edge segment's slope continues
  close(interpolate(-5, [0, 10], [0, 100]), -50);
  close(interpolate(15, [0, 10], [0, 100]), 150);
  close(interpolate(-5, [0, 10], [0, 100], { extrapolateLeft: "clamp" }), 0);
  close(interpolate(15, [0, 10], [0, 100], { extrapolateRight: "clamp" }), 100);
  close(interpolate(-5, [0, 10], [0, 100], { extrapolateLeft: "identity" }), -5);
  close(interpolate(42, [0, 10], [0, 100], { extrapolateRight: "identity" }), 42);
  // one side clamped, the other extended
  close(interpolate(15, [0, 10], [0, 100], { extrapolateLeft: "clamp" }), 150);
});

test("interpolate: easing applies per segment and validates ranges", () => {
  close(interpolate(5, [0, 10], [0, 1], { easing: Easing.in(Easing.quad) }), 0.25);
  close(interpolate(15, [10, 20], [0, 1], { easing: Easing.in(Easing.quad) }), 0.25);
  assert.throws(() => interpolate(1, [0, 0], [0, 1]));
  assert.throws(() => interpolate(1, [1, 0], [0, 1]));
  assert.throws(() => interpolate(1, [0, 1], [0, 1, 2]));
});

test("Easing: polynomial family, in/out/inOut", () => {
  close(Easing.poly(3)(0.5), 0.125);
  close(Easing.out(Easing.poly(3))(0.5), 0.875);
  close(Easing.inOut(Easing.poly(3))(0.25), 0.0625);
  close(Easing.inOut(Easing.poly(3))(0.75), 0.9375);
  for (const e of [Easing.linear, Easing.quad, Easing.cubic, Easing.sin, Easing.circle, Easing.bounce, Easing.out(Easing.poly(5)), Easing.inOut(Easing.sin)]) {
    close(e(0), 0);
    close(e(1), 1);
  }
  close(Easing.exp(1), 1);
  close(Easing.exp(0), Math.pow(2, -10));
  close(Easing.back(1.70158)(0), 0);
  assert.ok(Easing.back(1.70158)(0.2) < 0, "back dips below 0");
});

test("Easing.bezier: endpoints, symmetry, monotone, holds outside 0..1", () => {
  const e = Easing.bezier(0.16, 1, 0.3, 1);
  close(e(0), 0);
  close(e(1), 1);
  let last = 0;
  for (let t = 0; t <= 1; t += 0.01) {
    const v = e(t);
    assert.ok(v >= last - 1e-12);
    last = v;
  }
  const s = Easing.bezier(0.65, 0, 0.35, 1);
  close(s(0.5), 0.5, 1e-6);
  close(s(0.3) + s(0.7), 1, 1e-6);
  close(Easing.bezier(0.25, 0.25, 0.75, 0.75)(0.37), 0.37, 1e-9);
  assert.equal(e(-0.5), 0);
  assert.equal(e(1.5), 1);
  assert.throws(() => Easing.bezier(-0.1, 0, 1, 1));
});

test("spring: starts at rest, settles at the target", () => {
  assert.equal(spring({ frame: 0, fps: 30 }), 0);
  assert.equal(spring({ frame: -4, fps: 30 }), 0);
  close(spring({ frame: 600, fps: 30 }), 1, 1e-6);
  close(spring({ frame: 0, fps: 30, from: 3, to: 7 }), 3);
  close(spring({ frame: 600, fps: 30, from: 3, to: 7 }), 7, 1e-5);
  // the default spring overshoots; a critically damped one never does
  let peak = 0;
  let peakCrit = 0;
  for (let f = 0; f < 120; f++) {
    peak = Math.max(peak, spring({ frame: f, fps: 30 }));
    peakCrit = Math.max(peakCrit, spring({ frame: f, fps: 30, config: { damping: 20, stiffness: 100, mass: 1 } }));
  }
  assert.ok(peak > 1.05);
  assert.ok(peakCrit <= 1 + 1e-12);
});

test("spring: matches the damped harmonic oscillator", () => {
  // underdamped: x(t) = 1 - e^(-z w t) (cos wd t + z w / wd sin wd t)
  const k = 100, m = 1, c = 10;
  const w = Math.sqrt(k / m);
  const z = c / (2 * Math.sqrt(k * m));
  const wd = w * Math.sqrt(1 - z * z);
  const t = 0.4;
  const want = 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
  close(spring({ frame: 12, fps: 30, config: { damping: c, stiffness: k, mass: m } }), want, 1e-12);
  // fps only rescales time
  close(spring({ frame: 24, fps: 60 }), spring({ frame: 12, fps: 30 }), 1e-12);
  // delay shifts the start
  close(spring({ frame: 15, fps: 30, delay: 5 }), spring({ frame: 10, fps: 30 }), 1e-12);
});

test("spring: overshoot clamping and durationInFrames", () => {
  for (let f = 0; f < 90; f++) assert.ok(spring({ frame: f, fps: 30, config: { overshootClamping: true } }) <= 1);
  assert.equal(spring({ frame: 41, fps: 30, durationInFrames: 40 }), 1);
  const natural = measureSpring({ fps: 30 });
  assert.ok(natural > 10 && natural < 60);
  // stretching to the natural length changes nothing
  close(spring({ frame: 7, fps: 30, durationInFrames: natural }), spring({ frame: 7, fps: 30 }), 1e-12);
});

test("interpolateColors: hex, rgb, rgba; clamped ends", () => {
  assert.equal(interpolateColors(0.5, [0, 1], ["#000000", "#ffffff"]), "rgba(128, 128, 128, 1)");
  assert.equal(interpolateColors(-1, [0, 1], ["#ff0000", "#0000ff"]), "rgba(255, 0, 0, 1)");
  assert.equal(interpolateColors(2, [0, 1], ["#ff0000", "#0000ff"]), "rgba(0, 0, 255, 1)");
  assert.equal(interpolateColors(0.5, [0, 1], ["rgba(0, 0, 0, 0)", "rgb(200, 100, 50)"]), "rgba(100, 50, 25, 0.5)");
  assert.equal(interpolateColors(0.25, [0, 0.5, 1], ["#000", "#fff", "#000"]), "rgba(128, 128, 128, 1)");
  assert.throws(() => interpolateColors(0, [0, 1], ["nope", "#fff"]));
});

test("mixAudio: places a file at its start frame, trims to its window, scales by volume", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-mix-test-"));
  try {
    // one second of a constant 0.5 at 48 kHz
    const n = 48000;
    writeWav(path.join(dir, "tone.wav"), new Float32Array(n).fill(0.5), new Float32Array(n).fill(0.5));
    assert.equal(readWav(fs.readFileSync(path.join(dir, "tone.wav"))).rate, 48000);
    const { left } = mixAudio({ entries: [{ src: "/tone.wav", startFrame: 15, fromFrame: 15, toFrame: 45, volume: 0.5 }], publicDir: dir, fps: 30, frames: 60 });
    assert.equal(left.length, 96000);
    close(left[24000 - 10], 0); // before frame 15
    close(left[24000 + 10], 0.25, 1e-3); // heard from frame 15, at half volume
    close(left[72000 + 10], 0); // trimmed at frame 45
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
