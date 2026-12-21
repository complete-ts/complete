import { equal } from "node:assert/strict";
import { test } from "node:test";
import noRedundantLinks from "../src/rules/no-redundant-links.js";
import { testMarkdownlintRule } from "./utils.js";

test("normal link", () => {
  const input =
    "[Microsoft Teams Admin Center](https://admin.teams.microsoft.com)";
  const { errors } = testMarkdownlintRule(noRedundantLinks, input);
  equal(errors.length, 0);
});

test("redundant link", () => {
  const input =
    "[https://admin.teams.microsoft.com](https://admin.teams.microsoft.com)";
  const { errors } = testMarkdownlintRule(noRedundantLinks, input);
  equal(errors.length, 1);
});

test("link with different URL", () => {
  const input =
    "[https://admin.teams.microsoft.com](https://teams.microsoft.com)";
  const { errors } = testMarkdownlintRule(noRedundantLinks, input);
  equal(errors.length, 0);
});

test("bare URL", () => {
  const input = "https://admin.teams.microsoft.com";
  const { errors } = testMarkdownlintRule(noRedundantLinks, input);
  equal(errors.length, 0);
});
