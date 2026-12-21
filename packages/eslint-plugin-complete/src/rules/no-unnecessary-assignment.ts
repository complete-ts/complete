import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import { isTypeFlagSet, unionConstituents } from "ts-api-utils";
import ts from "typescript";
import { createRule } from "../utils.js";

const USELESS_OPERATORS_WITH_ZERO_ON_EITHER_SIDE: ReadonlySet<string> = new Set(
  ["+", "|"],
);

// "<<" is technically a useless operator, but we whitelist it so that bit flag enums will not cause
// false positives.
const USELESS_OPERATORS_WITH_ZERO_ON_RIGHT: ReadonlySet<string> = new Set([
  ...USELESS_OPERATORS_WITH_ZERO_ON_EITHER_SIDE,
  "-",
  ">>",
  ">>>",
]);

const USELESS_ASSIGNMENT_OPERATORS_WITH_ZERO: ReadonlySet<string> = new Set(
  [...USELESS_OPERATORS_WITH_ZERO_ON_RIGHT].map((value) => `${value}=`),
);

export type Options = [];

export type MessageIds =
  | "unnecessary"
  | "unnecessaryZero"
  | "unnecessaryEmptyString"
  | "unnecessaryShortCircuit";

export const noUnnecessaryAssignment = createRule<Options, MessageIds>({
  name: "no-unnecessary-assignment",
  meta: {
    type: "problem",
    docs: {
      description: "Disallows useless assignments",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      unnecessary:
        "This assignment is unnecessary because it would have no effect on the variable.",
      unnecessaryZero:
        'This assignment is unnecessary because the "{{ operator }}" operator in combination with 0 would have no effect on a number variable.',
      unnecessaryEmptyString:
        "This assignment is unnecessary because adding an empty string would have no effect on a string variable.",
      unnecessaryShortCircuit:
        'This short circuit assignment using the "{{operator}}" operator is unnecessary because it would have no effect on the variable.',
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    function nodeHasFlagSet(node: TSESTree.Node, flag: ts.TypeFlags): boolean {
      const type = parserServices.getTypeAtLocation(node);
      return isTypeFlagSet(type, flag);
    }

    function isBoolean(node: TSESTree.Node): boolean {
      return nodeHasFlagSet(node, ts.TypeFlags.BooleanLike);
    }

    function isNumber(node: TSESTree.Node): boolean {
      return nodeHasFlagSet(node, ts.TypeFlags.NumberLike);
    }

    function isString(node: TSESTree.Node): boolean {
      return nodeHasFlagSet(node, ts.TypeFlags.StringLike);
    }

    function isNull(node: TSESTree.Node): boolean {
      return nodeHasFlagSet(node, ts.TypeFlags.Null);
    }

    function isUndefined(node: TSESTree.Node): boolean {
      return nodeHasFlagSet(node, ts.TypeFlags.Undefined);
    }

    function isBooleanValue(
      node: TSESTree.Expression,
      value: boolean,
    ): boolean {
      // Checking for the literal value is fast, so we do that first.
      if (node.type === AST_NODE_TYPES.Literal && node.value === value) {
        return true;
      }

      const type = parserServices.getTypeAtLocation(node);
      return "intrinsicName" in type && type.intrinsicName === String(value);
    }

    function isNumberOrStringValue(
      node: TSESTree.Expression,
      value: number | string,
    ): boolean {
      // Checking for the literal value is fast, so we do that first.
      if (node.type === AST_NODE_TYPES.Literal && node.value === value) {
        return true;
      }

      const type = parserServices.getTypeAtLocation(node);
      return "value" in type && type.value === value;
    }

    /**
     * Checks whether the type includes `includedFlag` and none of its parts have `excludedFlag`.
     */
    function hasFlagAndNotOtherFlag(
      node: TSESTree.Expression,
      includedFlag: ts.TypeFlags,
      excludedFlag: ts.TypeFlags,
    ): boolean {
      if (nodeHasFlagSet(node, includedFlag)) {
        return true;
      }

      const types = unionConstituents(parserServices.getTypeAtLocation(node));
      return (
        types.some((t) => isTypeFlagSet(t, includedFlag))
        && types.every((t) => !isTypeFlagSet(t, excludedFlag))
      );
    }

    function checkEqualSign(node: TSESTree.AssignmentExpression) {
      const leftType = parserServices.getTypeAtLocation(node.left);
      const rightType = parserServices.getTypeAtLocation(node.right);

      const isLeftLiteral = isTypeFlagSet(leftType, ts.TypeFlags.Literal);
      const isRightLiteral = isTypeFlagSet(rightType, ts.TypeFlags.Literal);

      if (isLeftLiteral && isRightLiteral && leftType === rightType) {
        context.report({
          loc: node.loc,
          messageId: "unnecessary",
        });
      }
    }

    return {
      AssignmentExpression(node) {
        if (node.operator === "=") {
          checkEqualSign(node);
        } else if (
          USELESS_ASSIGNMENT_OPERATORS_WITH_ZERO.has(node.operator)
          && isNumber(node.left)
          && isLiteralZero(node.right)
        ) {
          context.report({
            loc: node.loc,
            messageId: "unnecessaryZero",
            data: {
              operator: node.operator,
            },
          });
        } else if (
          node.operator === "+="
          && isString(node.left)
          && isLiteralEmptyString(node.right)
        ) {
          context.report({
            loc: node.loc,
            messageId: "unnecessaryEmptyString",
          });
        }
      },

      BinaryExpression(node) {
        const hasUselessZeroOnRight =
          USELESS_OPERATORS_WITH_ZERO_ON_RIGHT.has(node.operator)
          && isNumber(node.left)
          && isLiteralZero(node.right);
        const hasUselessZeroOnLeft =
          USELESS_OPERATORS_WITH_ZERO_ON_EITHER_SIDE.has(node.operator)
          && isNumber(node.right)
          && isLiteralZero(node.left);
        if (hasUselessZeroOnRight || hasUselessZeroOnLeft) {
          context.report({
            loc: node.loc,
            messageId: "unnecessaryZero",
            data: {
              operator: node.operator,
            },
          });
        }

        // Plus is the only operator valid for strings.
        if (
          node.operator === "+"
          && ((isString(node.left) && isLiteralEmptyString(node.right))
            || (isString(node.right) && isLiteralEmptyString(node.left)))
        ) {
          context.report({
            loc: node.loc,
            messageId: "unnecessaryEmptyString",
          });
        }
      },

      LogicalExpression(node) {
        const { parent } = node;
        if (
          parent.type !== AST_NODE_TYPES.AssignmentExpression
          && parent.type !== AST_NODE_TYPES.VariableDeclarator
        ) {
          return;
        }

        const shortCircuitChecks: Record<
          TSESTree.LogicalExpression["operator"],
          ReadonlyArray<() => boolean>
        > = {
          "||": [
            () => isBoolean(node.left) && isBooleanValue(node.right, false),
            () => isNumber(node.left) && isNumberOrStringValue(node.right, 0),
            () => isString(node.left) && isNumberOrStringValue(node.right, ""),
          ],
          "&&": [
            () => isBoolean(node.left) && isBooleanValue(node.right, true),
          ],
          "??": [
            () =>
              hasFlagAndNotOtherFlag(
                node.left,
                ts.TypeFlags.Null,
                ts.TypeFlags.Undefined,
              ) && isNull(node.right),
            () =>
              hasFlagAndNotOtherFlag(
                node.left,
                ts.TypeFlags.Undefined,
                ts.TypeFlags.Null,
              ) && isUndefined(node.right),
          ],
        };

        if (shortCircuitChecks[node.operator].some((check) => check())) {
          context.report({
            loc: node.loc,
            messageId: "unnecessaryShortCircuit",
            data: {
              operator: node.operator,
            },
          });
        }
      },
    };
  },
});

function isLiteralZero(
  node: TSESTree.PrivateIdentifier | TSESTree.Expression,
): boolean {
  return node.type === AST_NODE_TYPES.Literal && node.value === 0;
}

function isLiteralEmptyString(
  node: TSESTree.PrivateIdentifier | TSESTree.Expression,
): boolean {
  if (node.type === AST_NODE_TYPES.Literal) {
    return node.value === "";
  }

  if (node.type === AST_NODE_TYPES.TemplateLiteral) {
    return (
      node.expressions.length === 0
      && node.quasis.every((quasi) => quasi.value.cooked === "")
    );
  }

  return false;
}
