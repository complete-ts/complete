import { trimPrefix } from "../completeCommon.js";
import type { MaxLengthOptions } from "../constants.js";
import { MAX_LENGTH, MAX_LENGTH_SCHEMA } from "../constants.js";
import { formatText } from "../format.js";
import { getJSDocComments, getTextFromJSDocComment } from "../jsdoc.js";
import {
  areStringsEqualExcludingTrailingSpaces,
  createRule,
} from "../utils.js";

const EXTRA_NUM_CHARACTERS_TO_FIT_ON_JSDOC_SINGLE_LINE = 4;

export type Options = MaxLengthOptions;

export type MessageIds = "incorrectlyFormatted";

export const formatJSDocComments = createRule<Options, MessageIds>({
  name: "format-jsdoc-comments",
  meta: {
    type: "layout",
    docs: {
      description:
        "Disallows `/**` comments longer than N characters and multi-line comments that can be merged together",
      recommended: true,
      requiresTypeChecking: false,
    },
    fixable: "whitespace",
    schema: MAX_LENGTH_SCHEMA,
    defaultOptions: [{ maxLength: MAX_LENGTH }],
    messages: {
      incorrectlyFormatted: "Comment is not formatted correctly.",
    },
  },
  create: (context, [{ maxLength }]) => ({
    Program() {
      for (const comment of getJSDocComments(context.sourceCode)) {
        const leftWhitespaceLength = comment.loc.start.column;
        const leftWhitespace = " ".repeat(leftWhitespaceLength);
        const originalComment = `${leftWhitespace}/*${comment.value}*/`;

        const text = getTextFromJSDocComment(comment.value);
        const effectiveMaxLength =
          maxLength - leftWhitespaceLength - " * ".length;
        let formattedText = formatText(text, effectiveMaxLength);

        // Disallow comments like: `/** *foo */`
        formattedText = trimPrefix(formattedText, "*", true);

        const canFitOnSingleLine = canFitOnSingleJSDocLine(
          formattedText,
          effectiveMaxLength,
        );

        const func = canFitOnSingleLine
          ? getJSDocCommentSingleLine
          : getJSDocCommentMultiLine;
        const formattedComment = func(formattedText, leftWhitespace);

        if (
          !areStringsEqualExcludingTrailingSpaces(
            originalComment,
            formattedComment,
          )
        ) {
          context.report({
            loc: comment.loc,
            messageId: "incorrectlyFormatted",
            fix: (fixer) => {
              const [commentStart, commentEnd] = comment.range;
              const commentBeginningOfLine =
                commentStart - comment.loc.start.column;
              const range = [commentBeginningOfLine, commentEnd] as const;

              return fixer.replaceTextRange(range, formattedComment);
            },
          });
        }
      }
    },
  }),
});

/**
 * JSDoc can be either single-line or multi-line. For example:
 *
 * ```ts
 * /** This is a single-line JSDoc comment. * /
 *
 * /**
 *  * This is a multi-line JSDoc comment.
 *  * /
 * ```
 */
function canFitOnSingleJSDocLine(text: string, effectiveMaxLength: number) {
  const textLines = text.split("\n");
  return (
    textLines.length === 1
    && text.length + EXTRA_NUM_CHARACTERS_TO_FIT_ON_JSDOC_SINGLE_LINE
      <= effectiveMaxLength
  );
}

function getJSDocCommentSingleLine(text: string, leftWhitespace: string) {
  return `${leftWhitespace}/** ${text} */`;
}

function getJSDocCommentMultiLine(text: string, leftWhitespace: string) {
  const header = `${leftWhitespace}/**`;
  const emptyLine = `${leftWhitespace} *`;
  const footer = `${leftWhitespace} */`;

  const linePrefix = `${emptyLine} `;

  const lines = text.split("\n");
  const commentLines = lines.map((line) =>
    line.trim() === "" ? emptyLine : `${linePrefix}${line}`,
  );
  const comments = commentLines.join("\n");

  return `${header}\n${comments}\n${footer}`;
}
