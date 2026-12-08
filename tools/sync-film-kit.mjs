#!/usr/bin/env node
// The skill ships a copy of part of remotion/ as templates/film, and a copy of engine/ (PERPLEX Render) as
// scripts/engine, so `npx skills add` users get both. Edit remotion/ or engine/, then run this.
// It also copies the site's drawn Earth (docs/globe.js, docs/coast.png) beside the films' page for it.
// `npm test` fails if any copy is out of date. It also refreshes this machine's installed copy
// (~/.claude/skills/perplex-studio) when there is one, so new sessions load what the repo has.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const KIT = ".agents/skills/perplex-studio/templates/film";
const ENGINE = ".agents/skills/perplex-studio/scripts/engine";
const EXAMPLES = ["Tessel", "Pelloway", "Sandlark", "Spokewell", "Oro", "Ferro", "Veyra"];
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));

export function kitFiles() {
  return [
    "remotion/package.json",
    "remotion/tsconfig.json",
    ...walk("remotion/types"),
    ...walk("remotion/public/fonts"),
    "remotion/src/index.ts",
    "remotion/src/Root.tsx",
    ...walk("remotion/src/studio"),
    ...["examples.ts", "ExamplesRoot.tsx", "shared.tsx", ...EXAMPLES.map((n) => `${n}.tsx`)].map((f) => `remotion/src/showcase/${f}`),
    // example media: scores, scripts, fonts and pictures. Generated audio and recorded clips stay out.
    ...EXAMPLES.map((n) => `remotion/public/showcase/${n.toLowerCase()}`).filter((d) => fs.existsSync(path.join(root, d))).flatMap(walk).filter((f) => !/\.wav$|timing\.json$|voice\.json$/.test(f)),
  ].map((f) => f.slice("remotion/".length));
}

/** PERPLEX Render as the skill runs it: everything in engine/ but its tests. */
export function engineFiles() {
  return walk("engine")
    .filter((f) => !/\.test\.mjs$/.test(f) && !f.split("/").includes("node_modules"))
    .map((f) => f.slice("engine/".length))
    .sort();
}

const read = (f) => {
  const b = fs.readFileSync(f);
  return /\.(tsx?|json|mjs|js|html|css)$/.test(f) ? Buffer.from(b.toString("utf8").replace(/\r\n/g, "\n")) : b;
};

function driftOf(want, from, to) {
  const have = fs.existsSync(path.join(root, to)) ? walk(to).map((f) => f.slice(to.length + 1)) : [];
  return [
    ...want.filter((f) => !have.includes(f) || !read(path.join(root, from, f)).equals(read(path.join(root, to, f)))).map((f) => `${to}/${f}`),
    ...have.filter((f) => !want.includes(f)).map((f) => `${to}/${f}`),
  ];
}

/** The site's drawn Earth, copied beside the films' page for it (remotion/public/showcase/earth/drawn.html). */
export const COPIES = [
  ["docs/globe.js", "remotion/public/showcase/earth/globe.js"],
  ["docs/coast.png", "remotion/public/showcase/earth/coast.png"],
];

/** Kit and engine paths that are missing, different or no longer wanted. */
export function drift() {
  const copies = COPIES.filter(([from, to]) => !fs.existsSync(path.join(root, to)) || !read(path.join(root, from)).equals(read(path.join(root, to)))).map(([, to]) => to);
  return [...driftOf(kitFiles(), "remotion", KIT), ...driftOf(engineFiles(), "engine", ENGINE), ...copies];
}

/** Every file the installers must name for the film kit and the engine (skill-relative). */
export function installerFiles() {
  return { engine: engineFiles().map((f) => `scripts/engine/${f}`), kit: kitFiles().map((f) => `templates/film/${f}`) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [files, from, to] of [[kitFiles(), "remotion", KIT], [engineFiles(), "engine", ENGINE]]) {
    fs.rmSync(path.join(root, to), { recursive: true, force: true });
    for (const f of files) {
      const dest = path.join(root, to, f);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, read(path.join(root, from, f)));
    }
  }
  for (const [from, to] of COPIES) fs.writeFileSync(path.join(root, to), read(path.join(root, from)));
  // the installers name every file
  const { engine, kit } = installerFiles();
  for (const [file, end] of [["install.sh", " \\"], ["install.ps1", ","]]) {
    const p = path.join(root, file);
    const src = fs.readFileSync(p, "utf8");
    const eol = src.includes("\r\n") ? "\r\n" : "\n";
    const lines = src.split(/\r?\n/).filter((l) => !l.includes('"templates/film/') && !l.includes('"scripts/engine/'));
    lines.splice(lines.findIndex((l) => l.includes('"templates/threejs-studio/index.html"')), 0, ...kit.map((f) => `    "${f}"${end}`));
    lines.splice(lines.findIndex((l) => l.includes('"scripts/studio-film.mjs"')) + 1, 0, ...engine.map((f) => `    "${f}"${end}`));
    const next = lines.join(eol);
    if (next !== src) {
      fs.writeFileSync(p, next);
      console.log(`${file} changed: it now lists the kit's new files. Commit it with the kit.`);
    }
  }
  console.log(`${kit.length} files in ${KIT}, ${engine.length} in ${ENGINE}`);
  // keep this machine's installed copy of the skill (what new sessions load) the same as the repo's
  const skill = path.join(root, ".agents/skills/perplex-studio");
  // ~/.claude/skills/perplex-studio is often a link to ~/.agents/skills/perplex-studio (npx skills add): refresh where it points
  const link = path.join(os.homedir(), ".claude", "skills", "perplex-studio");
  const installed = fs.existsSync(link) ? fs.realpathSync(link) : null;
  if (!process.argv.includes("--no-install") && installed && installed !== fs.realpathSync(skill)) {
    fs.cpSync(skill, installed, { recursive: true, force: true });
    const gone = (dir, rel = "") => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
      const r = path.join(rel, e.name);
      if (!fs.existsSync(path.join(skill, r))) return [r];
      return e.isDirectory() ? gone(dir, r) : [];
    });
    for (const r of gone(installed)) fs.rmSync(path.join(installed, r), { recursive: true, force: true });
    console.log(`installed copy refreshed: ${installed} (--no-install to skip)`);
  }
}
