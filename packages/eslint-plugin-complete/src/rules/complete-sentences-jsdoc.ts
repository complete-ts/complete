import type { CompleteSentenceMessageIds } from "../completeSentence.js";
import { reportIncompleteSentences } from "../completeSentence.js";
import { getJSDocComments, getTextFromJSDocComment } from "../jsdoc.js";
import { createRule } from "../utils.js";

export type Options = [];

export const completeSentencesJSDoc = createRule<
  Options,
  CompleteSentenceMessageIds
>({
  name: "complete-sentences-jsdoc",
  meta: {
    type: "problem",
    docs: {
      description: "Requires complete sentences for JSDoc comments",
      recommended: true,
      requiresTypeChecking: false,
    },
    schema: [],
    messages: {
      missingCapital:
        "JSDoc comments must contain complete sentences with a capital letter.\n{{ sentence }}",
      missingPeriod:
        "JSDoc comments must contain complete sentences with a trailing period.\n{{ sentence }}",
      doublePeriod:
        "JSDoc comments must not end with a double period. Did you make a typo?\n{{ sentence }}",
    },
  },
  create: (context) => ({
    Program() {
      for (const comment of getJSDocComments(context.sourceCode)) {
        const text = getTextFromJSDocComment(comment.value);
        reportIncompleteSentences(context, text, comment.range, comment.loc);
      }
    },
  }),
});
