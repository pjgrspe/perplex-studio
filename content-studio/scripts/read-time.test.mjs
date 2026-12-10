import { test } from "node:test";
import assert from "node:assert/strict";
import { readTime, judge } from "../../.agents/skills/perplex-studio/scripts/film-qa.mjs";

test("read time: a text shot needs 0.3 s per word + 1 s settled", () => {
  const cues = [
    { text: "Roasted in a garage. Not months ago.", settled: 0.6, out: 3.4 }, // 7 words need 3.1 s, has 2.8
    { text: "48 hours.", settled: 4, out: 5.6 },                              // 2 words need 1.6 s, has 1.6
  ];
  const short = readTime(cues);
  assert.equal(short.length, 1);
  assert.equal(short[0].words, 7);
  assert.equal(short[0].need, 3.1);
});

test("read time: film-qa fails a short text shot and skips when no cues are given", () => {
  const m = { info: { duration: 10, width: 1080, height: 1920 }, tex: [], endHold: { from: 9, length: 1 }, holds: [], opening: 0.5, sound: null };
  const one = (text) => judge(m, "film.mp4", { text }).find((r) => r.name === "read-time");
  assert.equal(one(undefined).status, "SKIP");
  assert.equal(one([{ text: "one two three four five six", settled: 1, out: 2 }]).status, "FAIL");
  assert.equal(one([{ text: "one two", settled: 1, out: 3 }]).status, "PASS");
});
