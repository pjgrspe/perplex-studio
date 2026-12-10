import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs, validate, budgetCheck, body, DEFAULT_MODEL } from "../../.agents/skills/perplex-studio/scripts/gen-video.mjs";

// a tiny real PNG made here, so the test needs no repo media
const frame = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "genvideo-")), "frame.png");
fs.writeFileSync(frame, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));

test("gen-video: no approved limit, no generation", () => {
  const o = parseArgs(["--first", frame, "--prompt", "p", "--out", "x.mp4"]);
  assert.throws(() => validate(o), /--limit/);
  assert.doesNotThrow(() => validate(parseArgs(["--first", frame, "--prompt", "p", "--estimate"])));
});

test("gen-video: options are checked against what HappyWan accepts", () => {
  const ok = ["--first", frame, "--prompt", "p", "--out", "x.mp4", "--limit", "5"];
  assert.throws(() => validate(parseArgs([...ok, "--seconds", "60"])), /2 to 45/);
  assert.throws(() => validate(parseArgs([...ok, "--res", "4k"])), /480p/);
  assert.throws(() => validate(parseArgs([...ok, "--aspect", "2:1"])), /aspect/);
  assert.throws(() => parseArgs(["--seed", "3"]), /unknown option/);
  assert.equal(parseArgs(ok).model, DEFAULT_MODEL);
});

test("gen-video: the job limit and the monthly cap both stop a shot", () => {
  const o = { limit: 5 };
  const month = new Date().toISOString().slice(0, 7);
  assert.equal(budgetCheck(o, 0.5, { entries: [{ usd: 4 }] }, { entries: [] }, 50), null);
  assert.match(budgetCheck(o, 1.5, { entries: [{ usd: 4 }] }, { entries: [] }, 50), /over its approved/);
  assert.match(budgetCheck(o, 0.5, { entries: [] }, { entries: [{ usd: 49.8, month }] }, 50), /monthly cap/);
  assert.equal(budgetCheck(o, 0.5, { entries: [] }, { entries: [{ usd: 49.8, month: "2000-01" }] }, 50), null);
});

test("gen-video: the last frame is sent only when given", () => {
  const o = { prompt: "p", seconds: 5, res: "720p", aspect: "9:16", audio: false };
  assert.equal(body(o, { first: "a" }).end_image_url, undefined);
  assert.equal(body(o, { first: "a", last: "b" }).end_image_url, "b");
});
