import { ESLintUtils } from "@typescript-eslint/utils";
import { unionConstituents } from "ts-api-utils";
import { getTypeName } from "../typeUtils.js";
import { createRule, getParentFunction } from "../utils.js";

export type Options = [];
export type MessageIds = "mismatchedReturnType";

export const strictUndefinedFunctions = createRule<Options, MessageIds>({
  name: "strict-undefined-functions",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows empty return statements in functions annotated as returning undefined",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      mismatchedReturnType:
        "You must explicitly return `undefined` in in functions that can return `undefined`.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    return {
      ReturnStatement(node) {
        if (node.argument !== null) {
          return;
        }

        const parentFunction = getParentFunction(node);
        if (parentFunction === undefined) {
          return;
        }

        const type = parserServices.getTypeAtLocation(parentFunction);
        const signatures = type.getCallSignatures();
        for (const signature of signatures) {
          const returnType = signature.getReturnType();
          for (const t of unionConstituents(returnType)) {
            const typeName = getTypeName(t);
            if (typeName === "undefined") {
              context.report({
                loc: node.loc,
                messageId: "mismatchedReturnType",
              });
            }
          }
        }
      },
    };
  },
});
