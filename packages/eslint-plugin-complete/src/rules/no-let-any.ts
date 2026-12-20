import { ESLintUtils } from "@typescript-eslint/utils";
import { isIntrinsicAnyType } from "ts-api-utils";
import { createRule } from "../utils.js";

export const noLetAny = createRule({
  name: "no-let-any",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows declaring variables with let that do not have a type",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      noType: "Variables must be declared with a type.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    return {
      VariableDeclaration(node) {
        if (node.kind !== "let") {
          return;
        }

        for (const declaration of node.declarations) {
          const type = parserServices.getTypeAtLocation(declaration.id);

          if (isIntrinsicAnyType(type)) {
            context.report({
              node,
              messageId: "noType",
            });
          }
        }
      },
    };
  },
});
