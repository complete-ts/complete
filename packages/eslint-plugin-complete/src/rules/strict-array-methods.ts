import { getConstrainedTypeAtLocation } from "@typescript-eslint/type-utils";
import type { TSESTree } from "@typescript-eslint/utils";
import { ESLintUtils } from "@typescript-eslint/utils";
import { isTypeFlagSet, unionConstituents } from "ts-api-utils";
import ts from "typescript";
import {
  getReturnTypes,
  isTypeArrayTupleTypeOrUnionOfArrayTupleTypes,
} from "../typeUtils.js";
import { createRule, getStaticMemberCall } from "../utils.js";

const ARRAY_METHODS_WITH_BOOLEAN_FUNCTIONS: ReadonlySet<string> = new Set([
  "every",
  "filter",
  "find",
  "findIndex",
  "findLast",
  "findLastIndex",
  "some",
]);

export const strictArrayMethods = createRule({
  name: "strict-array-methods",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires boolean return types on some specific array methods",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      conditionError:
        "Unexpected value in array method. A boolean expression is required.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);
    const checker = parserServices.program.getTypeChecker();

    function isArrayMethodInvocationWithBooleanFunction(
      node: TSESTree.CallExpression,
    ): boolean {
      const staticMemberCall = getStaticMemberCall(node);
      if (
        staticMemberCall === undefined
        || !ARRAY_METHODS_WITH_BOOLEAN_FUNCTIONS.has(
          staticMemberCall.methodName,
        )
      ) {
        return false;
      }

      const type = getConstrainedTypeAtLocation(
        parserServices,
        staticMemberCall.object,
      );
      return isTypeArrayTupleTypeOrUnionOfArrayTupleTypes(type, checker);
    }

    function firstArgumentHasBooleanReturnType(
      node: TSESTree.CallExpression,
    ): boolean {
      const argument = node.arguments[0];
      if (argument === undefined) {
        return false;
      }

      const returnTypes = getReturnTypes(parserServices, argument);
      return (
        returnTypes.length > 0
        && returnTypes.every((returnType) =>
          unionConstituents(returnType).every((t) =>
            isTypeFlagSet(t, ts.TypeFlags.BooleanLike),
          ),
        )
      );
    }

    return {
      CallExpression(node) {
        if (
          isArrayMethodInvocationWithBooleanFunction(node)
          && !firstArgumentHasBooleanReturnType(node)
        ) {
          context.report({
            loc: node.loc,
            messageId: "conditionError",
          });
        }
      },
    };
  },
});
