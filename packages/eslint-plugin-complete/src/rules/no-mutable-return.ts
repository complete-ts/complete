import type { TSESTree } from "@typescript-eslint/utils";
import { ESLintUtils } from "@typescript-eslint/utils";
import { unionConstituents } from "ts-api-utils";
import type { MutableCollectionKind } from "../typeUtils.js";
import { getMutableCollectionKind, getRealType } from "../typeUtils.js";
import { createRule } from "../utils.js";

type Options = [];
type MessageIds = "mutableArray" | "mutableMap" | "mutableSet";

const MESSAGE_IDS = {
  array: "mutableArray",
  map: "mutableMap",
  set: "mutableSet",
} as const satisfies Record<MutableCollectionKind, MessageIds>;

export const noMutableReturn = createRule<Options, MessageIds>({
  name: "no-mutable-return",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows returning mutable arrays, maps, and sets from functions",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      mutableArray:
        "Arrays that are returned from functions must be read-only. (Use the `readonly` keyword prefix or the `Readonly` utility type.)",
      mutableMap:
        "Maps that are returned from functions must be read-only. (Annotate the function using the `ReadonlyMap` type.)",
      mutableSet:
        "Sets that are returned from functions must be read-only. (Annotate the function using the `ReadonlySet` type.)",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    function checkReturnType(
      node: TSESTree.FunctionDeclaration | TSESTree.FunctionExpression,
    ) {
      const type = parserServices.getTypeAtLocation(node);
      const signatures = type.getCallSignatures();
      for (const signature of signatures) {
        const returnType = signature.getReturnType();
        const realReturnType = getRealType(parserServices.program, returnType);

        for (const t of unionConstituents(realReturnType)) {
          const mutableCollectionKind = getMutableCollectionKind(t);
          if (mutableCollectionKind !== undefined) {
            context.report({
              loc: getLoc(node),
              messageId: MESSAGE_IDS[mutableCollectionKind],
            });
          }
        }
      }
    }

    // We explicitly do not include `TSESTree.ArrowFunctionExpression` because arrow functions are
    // commonly used inside of other functions, which compartmentalize the mutations.
    return {
      FunctionDeclaration: checkReturnType,
      FunctionExpression: checkReturnType,
    };
  },
});

/**
 * Targets the return type of the function. If that does not exist, targets the name of the
 * function. If that does not exist, targets the entire function.
 */
function getLoc(
  node: TSESTree.FunctionDeclaration | TSESTree.FunctionExpression,
): TSESTree.SourceLocation {
  const { returnType } = node;
  if (returnType !== undefined) {
    // The return type location starts at the colon instead of at the type, which looks strange.
    // Thus, we fix this by manually adding 2 to account for the ": ".
    return {
      start: {
        line: returnType.loc.start.line,
        column: returnType.loc.start.column + 2,
      },
      end: returnType.loc.end,
    };
  }

  if (node.id !== null) {
    return node.id.loc;
  }

  return node.loc;
}
