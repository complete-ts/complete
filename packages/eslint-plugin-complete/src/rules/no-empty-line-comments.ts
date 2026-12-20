import { TSESTree } from "@typescript-eslint/utils";
import { createRule } from "../utils.js";

export const noEmptyLineComments = createRule({
  name: "no-empty-line-comments",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows empty line comments (and automatically removes them)",
      recommended: true,
      requiresTypeChecking: false,
    },
    fixable: "code",
    schema: [],
    messages: {
      isEmpty: "Empty line comments are not allowed.",
    },
  },
  create: (context) => ({
    Program() {
      const comments = context.sourceCode.getAllComments();
      const emptyLeadingLineComments = comments.filter(
        (comment) =>
          comment.type === TSESTree.AST_TOKEN_TYPES.Line // i.e., a "//" comment
          && comment.value.trim() === "",
      );

      for (const comment of emptyLeadingLineComments) {
        context.report({
          loc: comment.loc,
          messageId: "isEmpty",
          fix: (fixer) => fixer.replaceTextRange(comment.range, ""),
        });
      }
    },
  }),
});
