#!/usr/bin/env node
/**
 * PERPLEX Studio: Node CLI wrapper for table-compose.py (chained one-take end-frame compositor).
 *
 *   node table-compose.mjs layout.json [--out-dir shots] [--grid-preview flat-lay-grid.png] [--grid-only]
 *   node table-compose.mjs --help
 *
 * Requires Python 3 with numpy and Pillow. Exit codes: 0 success, 2 usage/setup error, 1 runtime error.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { probePython } from "./detect-engines.mjs";

const here = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const pyScript = path.join(here, "table-compose.py");

export function runCli(argv = process.argv.slice(2)) {
  const py = probePython();
  if (!py.available) {
    console.error("[err] Python 3 (with numpy and Pillow) is required for table-compose.");
    return (process.exitCode = 2);
  }
  const r = spawnSync(py.command, ["-B", pyScript, ...argv], { stdio: "inherit", windowsHide: true });
  if (r.error) {
    console.error(`[fail] could not start Python: ${r.error.message}`);
    return (process.exitCode = 1);
  }
  return (process.exitCode = r.status ?? 1);
}

const isMain = Boolean(process.argv[1]) && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) runCli();
