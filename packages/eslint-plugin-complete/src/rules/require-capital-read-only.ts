import { ESLintUtils } from "@typescript-eslint/utils";
import { isPropertyReadonlyInType } from "ts-api-utils";
import type ts from "typescript";
import type { CollectionKind } from "../typeUtils.js";
import { getMutableCollectionKind, getTypeName } from "../typeUtils.js";
import { createRule, getCapitalizedConstDeclarators } from "../utils.js";

export type Options = [];

export type MessageIds =
  "readOnlyArray" | "readOnlyMap" | "readOnlyObject" | "readOnlySet";

const MESSAGE_IDS = {
  array: "readOnlyArray",
  map: "readOnlyMap",
  set: "readOnlySet",
} as const satisfies Record<CollectionKind, MessageIds>;

export const requireCapitalReadOnly = createRule<Options, MessageIds>({
  name: "require-capital-read-only",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires maps/sets/arrays with a capital letter to be read-only",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      readOnlyMap:
        'Maps with a capital letter must be explicitly annotated as "ReadonlyMap".',
      readOnlySet:
        'Sets with a capital letter must be explicitly annotated as "ReadonlySet".',
      readOnlyArray:
        'Arrays with a capital letter must be explicitly annotated as "readonly" or "ReadonlyArray".',
      readOnlyObject:
        'Objects with a capital letter must be read-only. Try using a type annotation with the "Readonly" helper type.',
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);
    const checker = parserServices.program.getTypeChecker();

    return {
      VariableDeclaration(node) {
        for (const declaration of getCapitalizedConstDeclarators(node)) {
          const type = parserServices.getTypeAtLocation(declaration);

          const messageId = getErrorMessageId(type, checker);
          if (messageId === undefined) {
            continue;
          }

          context.report({
            node: declaration,
            messageId,
          });
        }
      },
    };
  },
});

function getErrorMessageId(
  type: ts.Type,
  checker: ts.TypeChecker,
): MessageIds | undefined {
  const typeName = getTypeName(type);
  if (typeName === undefined) {
    return undefined;
  }

  if (typeName === "__object" && !isReadOnlyObject(type, checker)) {
    return "readOnlyObject";
  }

  const mutableCollectionKind = getMutableCollectionKind(type);
  return mutableCollectionKind === undefined
    ? undefined
    : MESSAGE_IDS[mutableCollectionKind];
}

function isReadOnlyObject(type: ts.Type, checker: ts.TypeChecker): boolean {
  return type
    .getProperties()
    .every((property) =>
      isPropertyReadonlyInType(type, property.getEscapedName(), checker),
    );
}
