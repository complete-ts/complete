import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import { isTypeFlagSet } from "ts-api-utils";
import ts from "typescript";
import { createRule } from "../utils.js";

export const noStringLength0 = createRule({
  name: "no-string-length-0",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows checking for empty strings via the length method in favor of direct comparison to an empty string",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      noStringLength0:
        "Compare to an empty string directly instead of using the length method, as it is shorter and easier to read.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    function isStringLength(
      node: TSESTree.PrivateIdentifier | TSESTree.Expression,
    ): boolean {
      if (
        node.type !== AST_NODE_TYPES.MemberExpression
        || node.property.type !== AST_NODE_TYPES.Identifier
        || node.property.name !== "length"
      ) {
        return false;
      }

      const type = parserServices.getTypeAtLocation(node.object);

      return isTypeFlagSet(type, ts.TypeFlags.String);
    }

    return {
      BinaryExpression(node) {
        if (
          (is0(node.left) && isStringLength(node.right))
          || (is0(node.right) && isStringLength(node.left))
        ) {
          context.report({
            node,
            messageId: "noStringLength0",
          });
        }
      },
    };
  },
});

function is0(node: TSESTree.PrivateIdentifier | TSESTree.Expression): boolean {
  return node.type === AST_NODE_TYPES.Literal && node.raw === "0";
}
