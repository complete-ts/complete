import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";
import { isFirstLetterCapitalized } from "../completeCommon.js";
import { createRule } from "../utils.js";

export type Options = [];
export type MessageIds = "noConstAssertion";

const ARRAY_OR_OBJECT_EXPRESSION_TYPES: ReadonlySet<AST_NODE_TYPES> = new Set([
  AST_NODE_TYPES.ArrayExpression,
  AST_NODE_TYPES.ObjectExpression,
  AST_NODE_TYPES.TSSatisfiesExpression,
]);

export const requireCapitalConstAssertions = createRule<Options, MessageIds>({
  name: "require-capital-const-assertions",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires a capital letter for named objects and arrays that have a const assertion",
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
      if (node.kind !== "const") {
        return;
      }

      for (const declaration of node.declarations) {
        const { id } = declaration;
        if (
          id.type !== AST_NODE_TYPES.Identifier
          || !isFirstLetterCapitalized(id.name)
        ) {
          continue;
        }

        const { init } = declaration;
        if (
          init === null
          || !ARRAY_OR_OBJECT_EXPRESSION_TYPES.has(init.type)
          || (init.type === AST_NODE_TYPES.TSSatisfiesExpression
            && hasConstAssertion(init))
        ) {
          continue;
        }

        context.report({
          loc: node.loc,
          messageId: "noConstAssertion",
          fix: (fixer) =>
            // Inserting "as const" after a `satisfies` expression would put it in the wrong place.
            init.type === AST_NODE_TYPES.TSSatisfiesExpression
              ? // eslint-disable-next-line unicorn/no-null
                null
              : fixer.insertTextAfter(init, " as const"),
        });
      }
    },
  }),
});

/** The "as const" part is nested within the `TSSatisfiesExpression` node as another expression. */
function hasConstAssertion(init: TSESTree.TSSatisfiesExpression): boolean {
  const { expression } = init;
  if (expression.type !== AST_NODE_TYPES.TSAsExpression) {
    return false;
  }

  const { typeAnnotation } = expression;
  return (
    typeAnnotation.type === AST_NODE_TYPES.TSTypeReference
    && typeAnnotation.typeName.type === AST_NODE_TYPES.Identifier
    && typeAnnotation.typeName.name === "const"
  );
}
