import { ESLintUtils } from "@typescript-eslint/utils";
import { getReturnTypes, getTypeName } from "../typeUtils.js";
import { createRule } from "../utils.js";

export const noUndefinedReturnType = createRule({
  name: "no-undefined-return-type",
  meta: {
    type: "problem",
    docs: {
      description: "Disallows `undefined` return types on functions",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      undefinedReturnType:
        "Functions cannot have an `undefined` return type. Change the return type to `void` instead.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    return {
      FunctionDeclaration(node) {
        for (const returnType of getReturnTypes(parserServices, node)) {
          const typeName = getTypeName(returnType);
          if (typeName === "undefined") {
            context.report({
              loc: node.loc,
              messageId: "undefinedReturnType",
            });
          }
        }
      },
    };
  },
});
