import { lintCommands } from "complete-node";

await lintCommands(import.meta.dirname, [
  "astro check",
  "bun check --no-script --project ./scripts/tsconfig.json",
  "eslint",
]);
