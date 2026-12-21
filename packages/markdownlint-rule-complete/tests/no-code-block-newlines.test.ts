import { equal } from "node:assert/strict";
import { test } from "node:test";
import noCodeBlockNewlines from "../src/rules/no-code-block-newlines.js";
import { testMarkdownlintRule } from "./utils.js";

test("normal code block", () => {
  const input = `
\`\`\`txt
hello world
\`\`\``;
  const { errors } = testMarkdownlintRule(noCodeBlockNewlines, input);
  equal(errors.length, 0);
});

test("blank line on top", () => {
  const input = `
\`\`\`txt

hello world
\`\`\`
`;
  const output = `
\`\`\`txt
hello world
\`\`\`
`;
  const { errors, fixed } = testMarkdownlintRule(noCodeBlockNewlines, input);
  equal(errors.length, 1);
  equal(fixed, output);
});

test("blank line on bottom", () => {
  const input = `
\`\`\`txt
hello world

\`\`\`
`;
  const output = `
\`\`\`txt
hello world
\`\`\`
`;
  const { errors, fixed } = testMarkdownlintRule(noCodeBlockNewlines, input);
  equal(errors.length, 1);
  equal(fixed, output);
});
