import type { Rule } from "markdownlint";
import {
  countNewlines,
  getChildLineNumber,
  iterateInlineChildren,
} from "../utils.js";

const noSpaceBeforePunctuation: Rule = {
  names: ["no-space-before-punctuation"],
  description: "Accidental space before a period or comma.",
  tags: ["style"],
  parser: "markdownit",
  function: (params, onError) => {
    for (const { parent, child } of iterateInlineChildren(
      params.parsers.markdownit.tokens,
    )) {
      if (child.type !== "text") {
        continue;
      }

      for (let index = 1; index < child.content.length; index++) {
        const character = child.content[index];
        if (character !== "." && character !== ",") {
          continue;
        }

        const nextCharacter = child.content[index + 1];
        if (nextCharacter !== undefined && !/\s/v.test(nextCharacter)) {
          continue;
        }

        let firstSpaceIndex = index;
        while (child.content[firstSpaceIndex - 1] === " ") {
          firstSpaceIndex--;
        }

        const spacesToDelete = index - firstSpaceIndex;
        if (spacesToDelete === 0) {
          continue;
        }

        const contentBefore = child.content.slice(0, firstSpaceIndex);
        const lineNumber =
          getChildLineNumber(parent, child) + countNewlines(contentBefore);

        const line = params.lines[lineNumber - 1];
        if (line === undefined) {
          continue;
        }

        const lastLineInChild = contentBefore.slice(
          contentBefore.lastIndexOf("\n") + 1,
        );
        const columnOffset = line.indexOf(lastLineInChild);

        if (columnOffset !== -1) {
          onError({
            lineNumber,
            fixInfo: {
              editColumn: columnOffset + lastLineInChild.length + 1,
              deleteCount: spacesToDelete,
            },
          });
        }
      }
    }
  },
};

export default noSpaceBeforePunctuation;
