#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
export * from "../../.agents/skills/perplex-studio/scripts/render-campaign.mjs";
import { runCli } from "../../.agents/skills/perplex-studio/scripts/render-campaign.mjs";

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  runCli();
}
