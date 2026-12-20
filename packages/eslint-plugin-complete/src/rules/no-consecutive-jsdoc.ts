import { getJSDocComments } from "../jsdoc.js";
import { createRule } from "../utils.js";

export const noConsecutiveJSDoc = createRule({
  name: "no-consecutive-jsdoc",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows a JSDoc comment directly above another JSDoc comment",
      recommended: true,
      requiresTypeChecking: false,
    },
    schema: [],
    messages: {
      isConsecutive:
        "This JSDoc comment is directly above another JSDoc comment, so it does not document anything. Move it to the code that it describes, merge it with the comment below it, or delete it.",
    },
  },

  create: (context) => ({
    Program() {
      const jsDocComments = getJSDocComments(context.sourceCode);

      for (const [i, comment] of jsDocComments.entries()) {
        const nextComment = jsDocComments[i + 1];
        if (nextComment === undefined) {
          continue;
        }

        const textBetween = context.sourceCode.text.slice(
          comment.range[1],
          nextComment.range[0],
        );
        const isAdjacent = /^[^\S\n]*(?:\n[^\S\n]*)?$/v.test(textBetween);
        if (isAdjacent) {
          context.report({
            loc: comment.loc,
            messageId: "isConsecutive",
          });
        }
      }
    },
  }),
});
