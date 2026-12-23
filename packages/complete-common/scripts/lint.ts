import { monorepoLintCommands } from "complete-node";

await monorepoLintCommands(import.meta.dirname, ["bun run docs"], false, "bun");
