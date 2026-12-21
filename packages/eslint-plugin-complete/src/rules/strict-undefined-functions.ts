import { ESLintUtils } from "@typescript-eslint/utils";
import ts from "typescript";
import { getReturnTypes, isTypeFlagSetInUnion } from "../typeUtils.js";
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
        "You must explicitly return `undefined` in functions that can return `undefined`.",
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

        const returnTypes = getReturnTypes(parserServices, parentFunction);
        const canReturnUndefined = returnTypes.some((returnType) =>
          isTypeFlagSetInUnion(returnType, ts.TypeFlags.Undefined),
        );
        if (canReturnUndefined) {
          context.report({
            loc: node.loc,
            messageId: "mismatchedReturnType",
          });
        }
      },
    };
  },
});
