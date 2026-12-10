import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs, validate, budgetCheck, body, DEFAULT_MODEL } from "../../.agents/skills/perplex-studio/scripts/gen-video.mjs";
import * as img from "../../.agents/skills/perplex-studio/scripts/gen-image.mjs";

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

test("gen-image: each model gets only the options it accepts", () => {
  const base = ["--prompt", "p", "--out", "x.png", "--limit", "5"];
  assert.throws(() => img.validate(img.parseArgs([...base, "--model", "soul", "--ref", frame])), /no reference images/);
  assert.throws(() => img.validate(img.parseArgs([...base, "--model", "grok", "--count", "4"])), /--count/);
  assert.throws(() => img.validate(img.parseArgs([...base, "--model", "qwen", "--ref", frame, "--ref", frame, "--ref", frame, "--ref", frame])), /up to 3/);
  assert.throws(() => img.validate(img.parseArgs(["--prompt", "p", "--out", "x.png"])), /--limit/);
  assert.doesNotThrow(() => img.validate(img.parseArgs([...base, "--model", "soul", "--count", "4"])));
});

test("gen-image: requests go to the right endpoint with the right fields", () => {
  const o = (m, extra = []) => { const x = img.parseArgs(["--model", m, "--prompt", "p", "--out", "x.png", "--limit", "5", ...extra]); img.validate(x); return x; };
  assert.deepEqual(img.request(o("soul", ["--count", "4"])).body.batch_size, 4);
  assert.equal(img.request(o("grok"), ["u"]).body.image_urls[0], "u");
  assert.equal(img.request(o("qwen")).endpoint, "alibaba/qwen-image-3/text-to-image");
  assert.equal(img.request(o("qwen"), ["u"]).endpoint, "alibaba/qwen-image-3/edit");
  assert.deepEqual(img.outNames("a/b.png", 2), ["a/b-1.png", "a/b-2.png"]);
});
