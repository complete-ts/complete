// This script lints the monorepo. It does not run the lint scripts for each individual package. For
// that, use the "lint-all.ts" script.

import { DEFAULT_LINT_COMMANDS, lintCommands } from "complete-node";

/** The monorepo runs these tools with different arguments than the defaults. */
const OVERRIDDEN_TOOLS: ReadonlySet<string> = new Set([
  "complete-cli",
  "eslint",
  "tsc",
]);

const defaultLintCommands = DEFAULT_LINT_COMMANDS.filter((command) => {
  const tool = command.split(" ", 1)[0] ?? "";
  return !OVERRIDDEN_TOOLS.has(tool);
});

await lintCommands(import.meta.dirname, [
  ...defaultLintCommands,

  // The monorepo does not have a "scripts/tsconfig.json" file.
  "bun check --no-script",

  // We have to exclude the packages directory.
  "eslint scripts *.js *.mjs",

  // Check for template updates using the local version of "complete-cli".
  "bun ./packages/complete-cli/src/main.ts check --ignore build.ts,ci.yml,eslint.config.mjs,knip.config.js,lint.ts,tsconfig.json",

  // Use markdownlint to lint Markdown files.
  "markdownlint-cli2 **/*.md",

  // Use actionlint to lint the GitHub Actions workflows, including the one that new projects get.
  "actionlint",
  "actionlint packages/complete-cli/file-templates/static/.github/workflows/ci.yml",
]);
