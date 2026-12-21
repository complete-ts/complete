import { getConstrainedTypeAtLocation } from "@typescript-eslint/type-utils";
import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import { isTypeFlagSet, unionConstituents } from "ts-api-utils";
import ts from "typescript";
import { createRule } from "../utils.js";

export type Options = [];
export type MessageIds = "plusPlus" | "minusMinus";

export const preferPlusplus = createRule<Options, MessageIds>({
  name: "prefer-plusplus",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires `++` or `--` operators instead of assignment operators where applicable",
      recommended: true,
      requiresTypeChecking: true,
    },
    fixable: "code",
    schema: [],
    messages: {
      plusPlus: 'Use "++" instead, as it is more concise and easier to read.',
      minusMinus: 'Use "--" instead, as it is more concise and easier to read.',
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    return {
      AssignmentExpression(node) {
        if (node.operator !== "+=" && node.operator !== "-=") {
          return;
        }

        if (
          node.right.type !== AST_NODE_TYPES.Literal
          || node.right.raw !== "1"
        ) {
          return;
        }

        const type = getConstrainedTypeAtLocation(parserServices, node.left);
        const isNumber = unionConstituents(type).every((t) =>
          isTypeFlagSet(t, ts.TypeFlags.NumberLike),
        );
        if (!isNumber) {
          return;
        }

        const isPlus = node.operator === "+=";
        const newOperator = isPlus ? "++" : "--";

        context.report({
          loc: node.loc,
          messageId: isPlus ? "plusPlus" : "minusMinus",
          fix: (fixer) =>
            fixer.replaceText(
              node,
              context.sourceCode.getText(node.left) + newOperator,
            ),
        });
      },
    };
  },
});
