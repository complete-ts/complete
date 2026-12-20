import { isSeparatorLine } from "../comments.js";
import type { CompleteSentenceMessageIds } from "../completeSentence.js";
import { reportIncompleteSentences } from "../completeSentence.js";
import { JAVASCRIPT_RESERVED_WORDS_SET } from "../constants.js";
import {
  allCommentsInBlockAreCommentedOutArrayElements,
  getCommentBlocks,
  getLeadingLineComments,
} from "../leadingLineComments.js";
import { createRule } from "../utils.js";

export type Options = [];

export const completeSentencesLineComments = createRule<
  Options,
  CompleteSentenceMessageIds
>({
  name: "complete-sentences-line-comments",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires complete sentences for multi-line leading line comments",
      recommended: true,
      requiresTypeChecking: false,
    },
    schema: [],
    messages: {
      missingCapital:
        "Leading line comments must contain complete sentences with a capital letter.\n{{ sentence }}",
      missingPeriod:
        "Leading line comments must contain complete sentences with a trailing period.\n{{ sentence }}",
      doublePeriod:
        "Leading line comments must not end with a double period. Did you make a typo?\n{{ sentence }}",
    },
  },
  create: (context) => ({
    Program() {
      const leadingLineComments = getLeadingLineComments(context.sourceCode);
      const commentBlocks = getCommentBlocks(leadingLineComments);

      for (const [i, commentBlock] of commentBlocks.entries()) {
        // Commented out array elements are whitelisted.
        if (allCommentsInBlockAreCommentedOutArrayElements(commentBlock)) {
          continue;
        }

        // Comments in-between "separator lines" are whitelisted.
        const previousCommentBlock = commentBlocks[i - 1];
        if (
          previousCommentBlock !== undefined
          && isSeparatorLine(previousCommentBlock.mergedText)
        ) {
          continue;
        }
        const nextCommentBlock = commentBlocks[i + 1];
        if (
          nextCommentBlock !== undefined
          && isSeparatorLine(nextCommentBlock.mergedText)
        ) {
          continue;
        }

        // Unlike JSDoc comments, we want to whitelist comment blocks that begin with JavaScript
        // keywords. This is to make commenting out code less painful. e.g., `// const foo = 123;`
        const text = commentBlock.mergedText;
        const firstWord = getFirstWord(text);
        if (JAVASCRIPT_RESERVED_WORDS_SET.has(firstWord)) {
          continue;
        }

        const { firstComment, lastComment } = commentBlock;
        reportIncompleteSentences(
          context,
          text,
          [firstComment.range[0], lastComment.range[1]],
          {
            start: firstComment.loc.start,
            end: lastComment.loc.end,
          },
        );
      }
    },
  }),
});

function getFirstWord(text: string): string {
  const words = text.split(" ");
  const firstWord = words[0];
  if (firstWord === undefined) {
    return "";
  }

  // We want to match e.g., `console.log`.
  const parts = firstWord.split(".");
  const firstPart = parts[0];
  return firstPart ?? "";
}
