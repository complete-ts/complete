import { AST_NODE_TYPES } from "@typescript-eslint/utils";
import { createRule, getCapitalizedConstDeclarators } from "../utils.js";

export type Options = [];
export type MessageIds = "noConstAssertion";

const ARRAY_OR_OBJECT_EXPRESSION_TYPES: ReadonlySet<AST_NODE_TYPES> = new Set([
  AST_NODE_TYPES.ArrayExpression,
  AST_NODE_TYPES.ObjectExpression,
]);

export const requireCapitalConstAssertions = createRule<Options, MessageIds>({
  name: "require-capital-const-assertions",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires const assertions for objects and arrays assigned to capitalized variables",
      recommended: true,
      requiresTypeChecking: false,
    },
    fixable: "code",
    schema: [],
    messages: {
      noConstAssertion:
        "Variables with capital letters that assign an object or array must use const assertions.",
    },
  },
  create: (context) => ({
    VariableDeclaration(node) {
      for (const declaration of getCapitalizedConstDeclarators(node)) {
        const { init } = declaration;
        if (init === null) {
          continue;
        }

        const expression =
          init.type === AST_NODE_TYPES.TSSatisfiesExpression
            ? init.expression
            : init;
        if (!ARRAY_OR_OBJECT_EXPRESSION_TYPES.has(expression.type)) {
          continue;
        }

        context.report({
          loc: node.loc,
          messageId: "noConstAssertion",
          fix: (fixer) => fixer.insertTextAfter(expression, " as const"),
        });
      }
    },
  }),
});
