// Renders the middle frame of every composition we have made, on PERPLEX Render, and fails if any breaks.
// node tools/check-all-films.mjs [outDir]   (run after any engine change)
import fs from "node:fs"; import path from "node:path";
import { Renderer } from "../engine/render.mjs";
const out = process.argv[2] ?? "out/check-all"; fs.mkdirSync(out, { recursive: true });
const r = new Renderer({ publicDir: "remotion/public" });
const res = [];
for (const entry of ["remotion/src/index.ts", "remotion/src/showcase/index.ts"]) {
  for (const c of await r.list(entry)) {
    const f = Math.floor(c.durationInFrames / 2);
    try {
      const { shots: [s] } = await r.stills({ entry, comp: c.id, frames: [f], scale: 0.25, format: "jpeg" });
      const file = path.join(out, `${c.id}.jpg`); fs.writeFileSync(file, s.buffer);
      res.push(`ok   ${c.id} (${c.width}x${c.height}, frame ${f}, ${s.buffer.length} bytes)`);
    } catch (e) { res.push(`FAIL ${c.id}: ${String(e.message).slice(0, 160)}`); }
  }
}
await r.close();
console.log(res.join("\n")); const ok = res.filter((x) => x.startsWith("ok")).length;
console.log(`${ok}/${res.length} rendered`);
process.exit(ok === res.length ? 0 : 1);
