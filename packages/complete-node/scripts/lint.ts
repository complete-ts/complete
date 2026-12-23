import { monorepoLintCommands } from "../src/index.js";

await monorepoLintCommands(import.meta.dirname, ["bun run docs"], false, "bun");
