#!/usr/bin/env node
/**
 * PERPLEX Render bundle step: compiles a film entry (e.g. remotion/src/showcase/index.ts) with esbuild.
 * Films import "@perplex/frames", which resolves to our runtime (engine/runtime/index.tsx). The older
 * module name "remotion" resolves to the same runtime, so projects made before the switch still compile.
 * Output: <out>/index.html + <out>/bundle.js, served by render.mjs at /__perplex/<id>/ next to the
 * public folder (staticFile("x") resolves to /x).
 *
 *   node engine/bundle.mjs remotion/src/showcase/index.ts [outDir]
 *
 * esbuild, react and react-dom are loaded from remotion/node_modules (or --modules <dir>).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME = path.join(HERE, "runtime");

/** The module names a film may import our runtime by. */
export const FRAMES_SPECIFIER = "@perplex/frames";
export const LEGACY_SPECIFIERS = ["remotion"];

/** esbuild aliases: our runtime under both names, and one copy of React (the project's) for film and runtime alike. */
export function aliases(nm) {
  const runtime = path.join(RUNTIME, "index.tsx");
  return {
    [FRAMES_SPECIFIER]: runtime,
    ...Object.fromEntries(LEGACY_SPECIFIERS.map((s) => [s, runtime])),
    react: path.join(nm, "react"),
    "react-dom": path.join(nm, "react-dom"),
  };
}

/** Find the node_modules that holds esbuild + react: next to the entry, walking up, then remotion/. */
function findModules(entry, given) {
  if (given) return path.resolve(given);
  for (let d = path.dirname(path.resolve(entry)); ; d = path.dirname(d)) {
    const nm = path.join(d, "node_modules");
    if (fs.existsSync(path.join(nm, "esbuild")) && fs.existsSync(path.join(nm, "react-dom"))) return nm;
    if (path.dirname(d) === d) break;
  }
  for (const fallback of [path.join(HERE, "..", "remotion", "node_modules"), path.join(HERE, "node_modules")]) {
    if (fs.existsSync(path.join(fallback, "esbuild")) && fs.existsSync(path.join(fallback, "react-dom"))) return fallback;
  }
  throw new Error("cannot find node_modules with esbuild, react and react-dom next to the film; run studio-film.mjs start (or npm install in the film folder)");
}

export async function bundle({ entry, outDir, modules, minify = true } = {}) {
  const nm = findModules(entry, modules);
  const esbuild = createRequire(path.join(nm, "x.js"))("esbuild");
  const out = outDir ?? fs.mkdtempSync(path.join(os.tmpdir(), "perplex-bundle-"));
  fs.mkdirSync(out, { recursive: true });
  // the host goes first so it is listening when the entry calls registerRoot
  const boot = path.join(out, "boot.tsx");
  const rel = (p) => JSON.stringify(path.resolve(p).replaceAll("\\", "/"));
  fs.writeFileSync(boot, `import ${rel(path.join(RUNTIME, "host.tsx"))};\nimport ${rel(entry)};\n`);
  const t0 = Date.now();
  const result = await esbuild.build({
    metafile: true,
    entryPoints: [boot],
    bundle: true,
    outfile: path.join(out, "bundle.js"),
    format: "iife",
    platform: "browser",
    target: "chrome120",
    jsx: "automatic",
    minify,
    sourcemap: false,
    logLevel: "warning",
    nodePaths: [nm],
    alias: aliases(nm),
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".png": "file", ".jpg": "file", ".svg": "file", ".woff2": "file", ".json": "json" },
  });
  // clean-room guard: nothing from the original package may end up in our bundle
  const leaked = Object.keys(result.metafile.inputs).filter((f) => /node_modules[\\/](remotion|@remotion)[\\/]/.test(f));
  if (leaked.length) throw new Error(`bundle pulled in third-party renderer code: ${leaked.slice(0, 3).join(", ")}`);
  fs.writeFileSync(
    path.join(out, "index.html"),
    `<!doctype html>\n<html><head><meta charset="utf-8"><title>PERPLEX Render</title></head>\n<body style="margin:0"><script src="bundle.js"></script></body></html>\n`,
  );
  fs.rmSync(boot, { force: true });
  return { dir: out, ms: Date.now() - t0 };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [entry, outDir] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!entry) throw new Error("usage: node engine/bundle.mjs <entry.ts> [outDir]");
  const r = await bundle({ entry, outDir });
  console.log(`bundled ${entry} -> ${r.dir} in ${r.ms} ms`);
}
