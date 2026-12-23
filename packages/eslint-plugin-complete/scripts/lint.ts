import {
  $,
  assertGeneratedFilesUnchanged,
  lintScript,
  monorepoLintCommands,
} from "complete-node";
import path from "node:path";
import { generateCode } from "./generate.js";
import { CONFIGS_DIRECTORY_PATH } from "./generateRecommendedTS.js";
import { RULES_TS_PATH } from "./generateRulesTS.js";

const CODE_GENERATION_OUTPUT_PATHS = [
  RULES_TS_PATH,
  path.join(CONFIGS_DIRECTORY_PATH, "recommended.ts"),
] as const;

await lintScript(import.meta.dirname, async () => {
  await monorepoLintCommands(import.meta.dirname, [], true, "bun");

  // We cannot do generation at the same time as the other linting because it changes the
  // compilation output, creating a race condition.
  await checkCodeGeneration();
  await $`bun run docs:check`;
});

async function checkCodeGeneration() {
  await assertGeneratedFilesUnchanged(
    CODE_GENERATION_OUTPUT_PATHS,
    generateCode,
    "bun run generate",
  );
}
