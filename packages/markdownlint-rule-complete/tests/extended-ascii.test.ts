import { equal } from "node:assert/strict";
import { test } from "node:test";
import extendedAscii from "../src/rules/extended-ascii.js";
import { testMarkdownlintRule } from "./utils.js";

const A_WITH_DIAERESIS = "\u{C4}";
const C_WITH_CEDILLA = "\u{E7}";
const GRINNING_FACE_EMOJI = "\u{1F600}";
const LEFT_DOUBLE_QUOTE = "\u{201C}";
const RIGHT_DOUBLE_QUOTE = "\u{201D}";
const EM_DASH = "\u{2014}";
const CHECK_MARK_EMOJI = "\u{2705}";
const BOX_UP_AND_RIGHT = "\u{2514}";
const BOX_VERTICAL_AND_RIGHT = "\u{251C}";
const BOX_HORIZONTAL = "\u{2500}";

test("plain text", () => {
  const { errors } = testMarkdownlintRule(extendedAscii, "Plain text");
  equal(errors.length, 0);
});

test("non-ASCII characters", () => {
  // cspell:disable-next-line
  const input = `${A_WITH_DIAERESIS}ccented ${C_WITH_CEDILLA}haracters ${GRINNING_FACE_EMOJI} ${LEFT_DOUBLE_QUOTE}smart${RIGHT_DOUBLE_QUOTE} ${EM_DASH}`;
  const { errors } = testMarkdownlintRule(extendedAscii, input);
  equal(errors.length, 6);
});

test("whitelisted emoji", () => {
  const input = `Some ${CHECK_MARK_EMOJI} emoji`;
  const { errors } = testMarkdownlintRule(extendedAscii, input);
  equal(errors.length, 0);
});

test("allows specific characters in code blocks", () => {
  const input = `
\`\`\`
foo/
${BOX_UP_AND_RIGHT}${BOX_HORIZONTAL}${BOX_HORIZONTAL} bar/
    ${BOX_VERTICAL_AND_RIGHT}${BOX_HORIZONTAL}${BOX_HORIZONTAL} baz1
    ${BOX_UP_AND_RIGHT}${BOX_HORIZONTAL}${BOX_HORIZONTAL} baz2
\`\`\`
`;
  const { errors } = testMarkdownlintRule(extendedAscii, input);
  equal(errors.length, 0);
});
