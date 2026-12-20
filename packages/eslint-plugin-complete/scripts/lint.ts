import {
  $,
  assertGeneratedFilesUnchanged,
  lintCommands,
  lintScript,
} from "complete-node";
import path from "node:path";
import {
  CONFIGS_DIRECTORY_PATH,
  generateRecommendedTS,
} from "./generateRecommendedTS.js";
import { generateRulesTS, RULES_TS_PATH } from "./generateRulesTS.js";

const CODE_GENERATION_OUTPUT_PATHS = [
  RULES_TS_PATH,
  path.join(CONFIGS_DIRECTORY_PATH, "recommended.ts"),
] as const;

await lintScript(import.meta.dirname, async () => {
  await lintCommands(
    import.meta.dirname,
    [
      "tsc --noEmit",
      "tsc --noEmit --project ./scripts/tsconfig.json",
      "tsc --noEmit --project ./tests/tsconfig.json",
      "eslint",
    ],
    true,
  );

  // We cannot do generation at the same time as the other linting because it changes the
  // compilation output, creating a race condition.
  await checkCodeGeneration();
  await $`bun run docs:check`;
});

async function checkCodeGeneration() {
  await assertGeneratedFilesUnchanged(
    CODE_GENERATION_OUTPUT_PATHS,
    async () => {
      await generateRulesTS();
      await generateRecommendedTS();
    },
    "bun run generate",
  );
}
