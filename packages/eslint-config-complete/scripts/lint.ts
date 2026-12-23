import {
  assertGeneratedFilesUnchanged,
  monorepoLintCommands,
} from "complete-node";
import { WEBSITE_ROOT_PATH, setReadmeRules } from "./docs.js";

await monorepoLintCommands(
  import.meta.dirname,
  [["checkDocs", checkDocs]],
  false,
  "bun",
);

async function checkDocs() {
  await assertGeneratedFilesUnchanged(
    [WEBSITE_ROOT_PATH],
    async () => {
      await setReadmeRules(true);
    },
    "bun run docs",
  );
}
