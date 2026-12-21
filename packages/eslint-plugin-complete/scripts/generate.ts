import { $ } from "complete-node";
import { generateRecommendedTS } from "./generateRecommendedTS.js";
import { generateRulesTS } from "./generateRulesTS.js";

if (import.meta.main) {
  await generateAll();
}

export async function generateAll(): Promise<void> {
  console.log('Generating "rules.ts" and "recommended.ts"...');
  await generateCode();

  console.log(
    'Generating "website-root.md" and all of the individual rule docs...',
  );
  await $`bun run docs`;

  console.log("Success!");
}

/** Generating "rules.ts" must come first, since the other steps parse it. */
export async function generateCode(): Promise<void> {
  await generateRulesTS();
  await generateRecommendedTS();
}
