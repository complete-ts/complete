import { lintCommands } from "../src/index.js";

await lintCommands(import.meta.dirname, [
  "tsc --noEmit",
  "tsc --noEmit --project ./scripts/tsconfig.json",
  "eslint",
  "bun run docs",
]);
