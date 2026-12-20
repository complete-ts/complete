import { isTypeReferenceType } from "@typescript-eslint/type-utils";
import { ESLintUtils } from "@typescript-eslint/utils";
import { isIntrinsicAnyType } from "ts-api-utils";
import { createRule, getOrdinalSuffix } from "../utils.js";

export const noObjectAny = createRule({
  name: "no-object-any",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows declaring objects and arrays that do not have a type",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      noType:
        "Objects/arrays must be declared with a type. (The {{ ordinal }} type parameter is `any`.)",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);
    const checker = parserServices.program.getTypeChecker();

    return {
      VariableDeclarator(node) {
        // From: https://github.com/typescript-eslint/typescript-eslint/issues/781
        const type = parserServices.getTypeAtLocation(node.id);

        if (!isTypeReferenceType(type)) {
          return;
        }

        const typeArguments = checker.getTypeArguments(type);
        for (const [i, typeArgument] of typeArguments.entries()) {
          if (isIntrinsicAnyType(typeArgument)) {
            context.report({
              node,
              messageId: "noType",
              data: {
                ordinal: getOrdinalSuffix(i + 1), // e.g., 0 --> 1st
              },
            });
          }
        }
      },
    };
  },
});
