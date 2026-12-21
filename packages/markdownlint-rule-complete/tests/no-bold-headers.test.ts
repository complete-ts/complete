import { equal } from "node:assert/strict";
import { test } from "node:test";
import noBoldHeaders from "../src/rules/no-bold-headers.js";
import { testMarkdownlintRule } from "./utils.js";

test("no-bold-headers", () => {
  const input = `
# **Bold Title**

## **Bold Title**

### Partially **Bold**
`;
  const output = `
# Bold Title

## Bold Title

### Partially Bold
`;
  const { errors, fixed } = testMarkdownlintRule(noBoldHeaders, input);
  equal(errors.length, 3);
  equal(fixed, output);
});

test("no-bold-headers with underlined headers", () => {
  const input = `
**Bold Title**
==============

text

**Bold**
Title
---

text
`;
  const output = `
# Bold Title

text

## Bold Title

text
`;
  const { fixed } = testMarkdownlintRule(noBoldHeaders, input);
  equal(fixed, output);
});
