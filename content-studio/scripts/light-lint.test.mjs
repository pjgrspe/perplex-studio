import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSource } from "../../.agents/skills/perplex-studio/scripts/light-lint.mjs";

test("light lint: flags directionless, black and centred-glow lighting", () => {
  const src = `
    const a = { boxShadow: "0 14px 26px rgba(0,0,0,.45)" };
    const b = { boxShadow: "inset 0 0 0 8px red, 0 22px 44px rgba(0,0,0,.5)" };
    const c = { background: "radial-gradient(ellipse at 50% 50%, #000 0%, transparent 70%)" };`;
  const w = lintSource(src, "x.tsx").join("\n");
  assert.match(w, /straight down/);
  assert.match(w, /pure black/);
  assert.match(w, /centred radial glow/);
});

test("light lint: one directional, tinted light passes", () => {
  const src = `
    const a = { boxShadow: "-18px 24px 30px rgba(40,18,6,.45), -2px 3px 4px rgba(40,18,6,.6)" };
    const b = { boxShadow: "-12px 16px 22px rgba(40,18,6,.4)" };`;
  assert.deepEqual(lintSource(src, "x.tsx"), []);
});

test("light lint: two light directions are flagged", () => {
  const src = `const a = { boxShadow: "-10px 10px 20px rgba(40,18,6,.4)" }; const b = { boxShadow: "10px 10px 20px rgba(40,18,6,.4)" };`;
  assert.match(lintSource(src, "x.tsx").join("\n"), /two suns/);
});
