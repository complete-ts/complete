import { equal } from "node:assert/strict";
import { test } from "node:test";
import noImageAltText from "../src/rules/no-image-alt-text.js";
import { testMarkdownlintRule } from "./utils.js";

test("removes image alt text", () => {
  const input = "![foo](foo.png)";
  const { errors, fixed } = testMarkdownlintRule(noImageAltText, input);
  equal(errors.length, 1);
  equal(fixed, "![](foo.png)");
});

test("allows images without alt text", () => {
  const input = "![](foo.png)";
  const { errors } = testMarkdownlintRule(noImageAltText, input);
  equal(errors.length, 0);
});
