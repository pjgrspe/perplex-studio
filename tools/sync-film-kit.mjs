#!/usr/bin/env node
// The skill ships a copy of part of remotion/ as templates/film, so `npx skills add` users get it too.
// Edit remotion/, then run this. `npm test` fails if the copy is out of date.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const KIT = ".agents/skills/perplex-studio/templates/film";
const EXAMPLES = ["Tessel", "Pelloway", "Sandlark", "Spokewell", "Oro", "Ferro", "Veyra"];
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));

export function kitFiles() {
  return [
    "remotion/package.json",
    "remotion/tsconfig.json",
    ...walk("remotion/public/fonts"),
    "remotion/src/index.ts",
    "remotion/src/Root.tsx",
    ...walk("remotion/src/studio"),
    ...["examples.ts", "ExamplesRoot.tsx", "shared.tsx", ...EXAMPLES.map((n) => `${n}.tsx`)].map((f) => `remotion/src/showcase/${f}`),
    // example media: scores, scripts, fonts and pictures. Generated audio and recorded clips stay out.
    ...EXAMPLES.map((n) => `remotion/public/showcase/${n.toLowerCase()}`).filter((d) => fs.existsSync(path.join(root, d))).flatMap(walk).filter((f) => !/\.wav$|timing\.json$|voice\.json$/.test(f)),
  ].map((f) => f.slice("remotion/".length));
}

const read = (f) => {
  const b = fs.readFileSync(f);
  return /\.(tsx?|json)$/.test(f) ? Buffer.from(b.toString("utf8").replace(/\r\n/g, "\n")) : b;
};

/** Kit paths that are missing, different or no longer wanted. */
export function drift() {
  const want = kitFiles();
  const have = fs.existsSync(path.join(root, KIT)) ? walk(KIT).map((f) => f.slice(KIT.length + 1)) : [];
  return [...want.filter((f) => !have.includes(f) || !read(path.join(root, "remotion", f)).equals(read(path.join(root, KIT, f)))), ...have.filter((f) => !want.includes(f))];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.rmSync(path.join(root, KIT), { recursive: true, force: true });
  for (const f of kitFiles()) {
    const to = path.join(root, KIT, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, read(path.join(root, "remotion", f)));
  }
  // the installers name every file
  const list = kitFiles().map((f) => `templates/film/${f}`);
  for (const [file, end] of [["install.sh", " \\"], ["install.ps1", ","]]) {
    const p = path.join(root, file);
    const src = fs.readFileSync(p, "utf8");
    const eol = src.includes("\r\n") ? "\r\n" : "\n";
    const lines = src.split(/\r?\n/).filter((l) => !l.includes('"templates/film/'));
    const at = lines.findIndex((l) => l.includes('"templates/threejs-studio/index.html"'));
    lines.splice(at, 0, ...list.map((f) => `    "${f}"${end}`));
    fs.writeFileSync(p, lines.join(eol));
  }
  console.log(`${list.length} files in ${KIT}`);
}
