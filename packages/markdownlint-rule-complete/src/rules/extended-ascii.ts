import type { Rule } from "markdownlint";
import {
  countNewlines,
  getChildLineNumber,
  iterateInlineChildren,
} from "../utils.js";

const CHECK_MARK_EMOJI = "\u{2705}";
const CROSS_MARK_EMOJI = "\u{274C}";
const EMOJI_WHITELIST: ReadonlySet<string> = new Set([
  CHECK_MARK_EMOJI,
  CROSS_MARK_EMOJI,
]);

/**
 * Based on:
 * https://github.com/DavidAnson/markdownlint-rule-extended-ascii/blob/main/extended-ascii.cjs
 */
const extendedAscii: Rule = {
  names: ["extended-ascii"],
  description:
    "Only printable ASCII characters (and a few whitelisted emoji) are allowed",
  tags: ["accessibility"],
  parser: "markdownit",
  function: (params, onError) => {
    for (const { parent, child } of iterateInlineChildren(
      params.parsers.markdownit.tokens,
    )) {
      if (child.type !== "text") {
        continue;
      }

      let characterIndex = 0;
      for (const character of child.content) {
        if (EMOJI_WHITELIST.has(character)) {
          characterIndex += character.length;
          continue;
        }

        const codePoint = character.codePointAt(0);
        if (codePoint !== undefined && codePoint >= 0x20 && codePoint <= 0x7e) {
          characterIndex += character.length;
          continue;
        }

        const lineOffset = countNewlines(
          child.content.slice(0, characterIndex),
        );

        onError({
          lineNumber: getChildLineNumber(parent, child) + lineOffset,
          detail: `Blocked character: '${character}'`,
        });

        characterIndex += character.length;
      }
    }
  },
};

export default extendedAscii;
