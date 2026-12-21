import { getConstrainedTypeAtLocation } from "@typescript-eslint/type-utils";
import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import { isTypeArrayTupleTypeOrUnionOfArrayTupleTypes } from "../typeUtils.js";
import {
  createRule,
  getForOfMethodCall,
  getStaticMemberCall,
} from "../utils.js";

export type Options = [];
export type MessageIds = "noExplicitArray";

export const noExplicitArrayLoops = createRule<Options, MessageIds>({
  name: "no-explicit-array-loops",
  meta: {
    type: "problem",
    docs: {
      description: "Disallows explicit iteration for arrays",
      recommended: true,
      requiresTypeChecking: true,
    },
    fixable: "code",
    schema: [],
    messages: {
      noExplicitArray:
        'Explicit iteration over arrays is disallowed. (Get rid of the "Object.values()".)',
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);
    const checker = parserServices.program.getTypeChecker();

    function isArray(node: TSESTree.Node): boolean {
      const type = getConstrainedTypeAtLocation(parserServices, node);
      return isTypeArrayTupleTypeOrUnionOfArrayTupleTypes(type, checker);
    }

    function report(
      node: TSESTree.ForOfStatement,
      property: TSESTree.Identifier,
      array: TSESTree.Node,
    ) {
      context.report({
        loc: property.loc,
        messageId: "noExplicitArray",
        fix: (fixer) =>
          fixer.replaceText(node.right, context.sourceCode.getText(array)),
      });
    }

    return {
      ForOfStatement(node) {
        const forOfMethodCall = getForOfMethodCall(node);
        if (forOfMethodCall?.methodName === "values") {
          const { object, property } = forOfMethodCall;
          if (isArray(object)) {
            report(node, property, object);
          }
          return;
        }

        const objectValuesArgument = getObjectValuesArgument(node);
        if (objectValuesArgument === undefined) {
          return;
        }

        const { argument, property } = objectValuesArgument;
        if (isArray(argument)) {
          report(node, property, argument);
        }
      },
    };
  },
});

/** Matches `for (const x of Object.values(foo))`. */
function getObjectValuesArgument(node: TSESTree.ForOfStatement):
  | {
      readonly argument: TSESTree.Expression;
      readonly property: TSESTree.Identifier;
    }
  | undefined {
  const staticMemberCall = getStaticMemberCall(node.right);
  if (
    staticMemberCall === undefined
    || staticMemberCall.object.type !== AST_NODE_TYPES.Identifier
    || staticMemberCall.object.name !== "Object"
    || staticMemberCall.methodName !== "values"
  ) {
    return undefined;
  }

  const { arguments: callArguments } = staticMemberCall.callExpression;
  const [argument] = callArguments;
  return argument === undefined
    || callArguments.length > 1
    || argument.type === AST_NODE_TYPES.SpreadElement
    ? undefined
    : {
        argument,
        property: staticMemberCall.property,
      };
}
