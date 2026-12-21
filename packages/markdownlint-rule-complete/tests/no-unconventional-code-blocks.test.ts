import { equal } from "node:assert/strict";
import { test } from "node:test";
import noUnconventionalCodeBlocks from "../src/rules/no-unconventional-code-blocks.js";
import { testMarkdownlintRule } from "./utils.js";

test("no-unconventional-code-blocks", () => {
  const input = `
\`\`\`bash
ls
\`\`\`
`;
  const output = `
\`\`\`sh
ls
\`\`\`
`;
  const { errors, fixed } = testMarkdownlintRule(
    noUnconventionalCodeBlocks,
    input,
  );
  equal(errors.length, 1);
  equal(fixed, output);
});
