import { getJSDocComments } from "../jsdoc.js";
import { createRule } from "../utils.js";

export const noEmptyJSDoc = createRule({
  name: "no-empty-jsdoc",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows empty JSDoc comments (and automatically removes them)",
      recommended: true,
      requiresTypeChecking: false,
    },
    fixable: "code",
    schema: [],
    messages: {
      isEmpty: "Empty JSDoc comments are not allowed.",
    },
  },
  create: (context) => ({
    Program() {
      for (const comment of getJSDocComments(context.sourceCode)) {
        const text = comment.value.trim();
        const textWithoutAsterisks = text.replaceAll("*", "");
        const commentBody = textWithoutAsterisks.trim();

        if (commentBody === "") {
          context.report({
            loc: comment.loc,
            messageId: "isEmpty",
            fix: (fixer) => fixer.replaceTextRange(comment.range, ""),
          });
        }
      }
    },
  }),
});
