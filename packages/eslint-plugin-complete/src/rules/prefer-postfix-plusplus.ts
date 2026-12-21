import { createRule } from "../utils.js";

export const preferPostfixPlusplus = createRule({
  name: "prefer-postfix-plusplus",
  meta: {
    type: "problem",
    docs: {
      description: "Requires `i++` instead of `++i` and `i--` instead of `--i`",
      recommended: true,
      requiresTypeChecking: false,
    },
    schema: [],
    messages: {
      plusPlus: 'You must use postfix "++" instead of prefix "++".',
      minusMinus: 'You must use postfix "--" instead of prefix "--".',
    },
  },
  create: (context) => ({
    UpdateExpression(node) {
      if (!node.prefix) {
        return;
      }

      const messageId = node.operator === "++" ? "plusPlus" : "minusMinus";
      context.report({
        loc: node.loc,
        messageId,
      });
    },
  }),
});
