import { assertGeneratedFilesUnchanged, lintCommands } from "complete-node";
import path from "node:path";
import { setReadmeRules } from "./docs.js";

const README_PATH = path.resolve(import.meta.dirname, "..", "website-root.md");

await lintCommands(import.meta.dirname, [
  "tsc --noEmit",
  "tsc --noEmit --project ./scripts/tsconfig.json",
  "eslint",
  [
    "checkDocs",
    assertGeneratedFilesUnchanged(
      [README_PATH],
      async () => {
        await setReadmeRules(true);
      },
      "bun run docs",
    ),
  ],
]);
