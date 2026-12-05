#!/usr/bin/env node
// Regenerates remotion/types/perplex-frames/index.d.ts (the types films see for "@perplex/frames") from
// engine/runtime/index.tsx with tsc. math.d.ts is written by hand. Run after changing the runtime's exports,
// then node tools/sync-film-kit.mjs.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsc = path.join(root, "remotion/node_modules/typescript/bin/tsc");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "frames-types-"));
execFileSync(process.execPath, [tsc, path.join(root, "engine/runtime/index.tsx"), "--declaration", "--emitDeclarationOnly", "--allowJs", "--jsx", "react-jsx", "--skipLibCheck", "--target", "ES2022", "--module", "ESNext", "--moduleResolution", "Bundler", "--esModuleInterop", "--typeRoots", path.join(root, "remotion/node_modules/@types"), "--outDir", tmp], { stdio: "inherit" });
const body = fs.readFileSync(path.join(tmp, "index.d.ts"), "utf8").replace('"./math.mjs"', '"./math"');
const head = '// Types for "@perplex/frames", the PERPLEX Render runtime (engine/runtime/index.tsx). Generated from it with tsc; see tools/frames-types.mjs.\n';
fs.writeFileSync(path.join(root, "remotion/types/perplex-frames/index.d.ts"), head + body);
fs.rmSync(tmp, { recursive: true, force: true });
console.log("wrote remotion/types/perplex-frames/index.d.ts");
