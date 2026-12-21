import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import { getCollection } from "../typeUtils.js";
import { createRule, getStaticMemberCall } from "../utils.js";

type Options = [];

type MessageIds =
  | "noObjectEntriesMap"
  | "noObjectKeysMap"
  | "noObjectValuesMap"
  | "noObjectEntriesSet"
  | "noObjectKeysSet"
  | "noObjectValuesSet";

const MESSAGE_IDS: ReadonlyMap<
  string,
  Record<"map" | "set", MessageIds>
> = new Map([
  [
    "entries",
    {
      map: "noObjectEntriesMap",
      set: "noObjectEntriesSet",
    },
  ],
  [
    "keys",
    {
      map: "noObjectKeysMap",
      set: "noObjectKeysSet",
    },
  ],
  [
    "values",
    {
      map: "noObjectValuesMap",
      set: "noObjectValuesSet",
    },
  ],
]);

export const noObjectMethodsWithMapSet = createRule<Options, MessageIds>({
  name: "no-object-methods-with-map-set",
  meta: {
    type: "problem",
    docs: {
      description: "Disallows using object methods with maps and sets",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      noObjectEntriesMap:
        "You cannot use the `Object.entries` method with a map. Consider using the `entries` method on the map instead.",
      noObjectKeysMap:
        "You cannot use the `Object.keys` method with a map. Consider using the `keys` method on the map instead.",
      noObjectValuesMap:
        "You cannot use the `Object.values` method with a map. Consider using the `values` method on the map instead.",
      noObjectEntriesSet:
        "You cannot use the `Object.entries` method with a set. Consider using the `entries` method on the set instead.",
      noObjectKeysSet:
        "You cannot use the `Object.keys` method with a set. Consider using the `keys` method on the set instead.",
      noObjectValuesSet:
        "You cannot use the `Object.values` method with a set. Consider using the `values` method on the set instead.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    return {
      CallExpression(node) {
        const staticMemberCall = getStaticMemberCall(node);
        if (
          staticMemberCall === undefined
          || staticMemberCall.object.type !== AST_NODE_TYPES.Identifier
          || staticMemberCall.object.name !== "Object"
        ) {
          return;
        }

        const messageIds = MESSAGE_IDS.get(staticMemberCall.methodName);
        const firstArgument = node.arguments[0];
        if (messageIds === undefined || firstArgument === undefined) {
          return;
        }

        const type = parserServices.getTypeAtLocation(firstArgument);
        const collection = getCollection(type);
        if (collection === undefined || collection.kind === "array") {
          return;
        }

        context.report({
          loc: node.loc,
          messageId: messageIds[collection.kind],
        });
      },
    };
  },
});
