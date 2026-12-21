import { assertGeneratedFilesUnchanged, lintCommands } from "complete-node";
import { README_PATH, setReadmeRules } from "./docs.js";

await lintCommands(import.meta.dirname, [
  "tsc --noEmit",
  "tsc --noEmit --project ./scripts/tsconfig.json",
  "eslint",
  ["checkDocs", checkDocs],
]);

async function checkDocs() {
  await assertGeneratedFilesUnchanged(
    [README_PATH],
    async () => {
      await setReadmeRules(true);
    },
    "bun run docs",
  );
}
