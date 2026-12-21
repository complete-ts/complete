import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import type ts from "typescript";
import {
  checkPropertyOrder,
  getPropertyOrderFromNames,
} from "../sortProperties.js";
import { createRule } from "../utils.js";

type Options = [];
type MessageIds = "incorrectOrder";

interface DeclaredProperty {
  readonly name: string;
  readonly declaringTypeIndex: number;
  readonly position: number;
}

export const sortDestructuredProperties = createRule<Options, MessageIds>({
  name: "sort-destructured-properties",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires destructured object properties to match the declared type order",
      recommended: true,
      requiresTypeChecking: true,
    },
    fixable: "code",
    schema: [],
    messages: {
      incorrectOrder:
        "Destructured property `{{ earlierName }}` must be before `{{ laterName }}` to match the declared type order.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    return {
      ObjectPattern(node) {
        const type = parserServices.getTypeAtLocation(node);
        const propertyOrder = getPropertyOrder(type);

        if (propertyOrder.size === 0) {
          return;
        }

        checkPropertyOrder({
          context,
          properties: node.properties.filter(
            (property) => property.type === AST_NODE_TYPES.Property,
          ),
          propertyOrder,
          messageId: "incorrectOrder",
          fixable: true,
          getSeparator: () => ", ",
        });
      },
    };
  },
});

/**
 * The checker lists the properties of a mapped type such as `Pick` in the order of its key union,
 * and the order of a union depends on which files the checker loaded first. Thus, we sort the
 * properties of each declaring type by their position in the source code, and keep the declaring
 * types in the order that the checker lists them.
 */
function getPropertyOrder(type: ts.Type): ReadonlyMap<string, number> {
  const declaringTypeIndexes = new Map<ts.Node, number>();
  const declaredProperties: DeclaredProperty[] = [];

  for (const property of type.getProperties()) {
    const declaration = property.getDeclarations()?.[0];
    if (declaration === undefined) {
      continue;
    }

    let declaringTypeIndex = declaringTypeIndexes.get(declaration.parent);
    if (declaringTypeIndex === undefined) {
      declaringTypeIndex = declaringTypeIndexes.size;
      declaringTypeIndexes.set(declaration.parent, declaringTypeIndex);
    }

    declaredProperties.push({
      name: property.getName(),
      declaringTypeIndex,
      position: declaration.pos,
    });
  }

  const sortedProperties = declaredProperties.toSorted((a, b) =>
    a.declaringTypeIndex === b.declaringTypeIndex
      ? a.position - b.position
      : a.declaringTypeIndex - b.declaringTypeIndex,
  );

  return getPropertyOrderFromNames(sortedProperties.map(({ name }) => name));
}
