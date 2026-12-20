import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import ts from "typescript";
import { getRealType, isTypeFlagSetInUnion } from "../typeUtils.js";
import { createRule } from "../utils.js";

export const noVoidReturnType = createRule({
  name: "no-void-return-type",
  meta: {
    type: "problem",
    docs: {
      description: "Disallows `void` return types on non-exported functions",
      recommended: true,
      requiresTypeChecking: true,
    },
    fixable: "code",
    schema: [],
    messages: {
      voidReturnType:
        "Non-exported functions cannot have a `void` return type. Remove the `void` keyword.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    return {
      FunctionDeclaration(node) {
        // Exported functions are exempt from this rule.
        const { parent } = node;
        if (
          parent.type === AST_NODE_TYPES.ExportNamedDeclaration
          || parent.type === AST_NODE_TYPES.ExportDefaultDeclaration
        ) {
          return;
        }

        const { returnType } = node;
        if (returnType === undefined) {
          return;
        }
        const { typeAnnotation } = returnType;

        // Whitelist "asserts foo is bar" functions.
        if (typeAnnotation.type === AST_NODE_TYPES.TSTypePredicate) {
          return;
        }

        const type = parserServices.getTypeAtLocation(typeAnnotation);

        if (isVoidOrPromiseVoid(parserServices.program, type)) {
          context.report({
            loc: typeAnnotation.loc,
            messageId: "voidReturnType",
            fix: (fixer) => fixer.remove(returnType),
          });
        }
      },
    };
  },
});

function isVoidOrPromiseVoid(program: ts.Program, type: ts.Type): boolean {
  const realType = getRealType(program, type);
  return isTypeFlagSetInUnion(realType, ts.TypeFlags.Void);
}
