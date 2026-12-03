#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
export * from "../../.agents/skills/perplex-studio/scripts/validate-campaign.mjs";
import { runCli } from "../../.agents/skills/perplex-studio/scripts/validate-campaign.mjs";

function resolveRealPath(filePath) {
  try {
    return fs.realpathSync(filePath);
  } catch {
    return path.resolve(filePath);
  }
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  resolveRealPath(process.argv[1]) === resolveRealPath(fileURLToPath(import.meta.url));
if (isDirectRun) {
  runCli();
}
