import { getConstrainedTypeAtLocation } from "@typescript-eslint/type-utils";
import { ESLintUtils } from "@typescript-eslint/utils";
import { getCollection } from "../typeUtils.js";
import { createRule, getForOfMethodCall } from "../utils.js";

type Options = [];
type MessageIds = "noExplicitMap" | "noExplicitSet";

const EXPLICIT_ITERATION = {
  map: {
    messageId: "noExplicitMap",
    explicitMethodName: "entries",
  },
  set: {
    messageId: "noExplicitSet",
    explicitMethodName: "values",
  },
} as const satisfies Record<
  "map" | "set",
  { messageId: MessageIds; explicitMethodName: string }
>;

export const noExplicitMapSetLoops = createRule<Options, MessageIds>({
  name: "no-explicit-map-set-loops",
  meta: {
    type: "problem",
    docs: {
      description: "Disallows explicit iteration for maps and sets",
      recommended: true,
      requiresTypeChecking: true,
    },
    fixable: "code",
    schema: [],
    messages: {
      noExplicitMap:
        'Explicit iteration over maps is disallowed. (Get rid of the ".entries()".)',
      noExplicitSet:
        'Explicit iteration over sets is disallowed. (Get rid of the ".values()".)',
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);

    return {
      ForOfStatement(node) {
        const forOfMethodCall = getForOfMethodCall(node);
        if (forOfMethodCall === undefined) {
          return;
        }

        const { object, property, methodName } = forOfMethodCall;
        const type = getConstrainedTypeAtLocation(parserServices, object);
        const collection = getCollection(type);
        if (collection === undefined || collection.kind === "array") {
          return;
        }

        const { messageId, explicitMethodName } =
          EXPLICIT_ITERATION[collection.kind];
        if (methodName !== explicitMethodName) {
          return;
        }

        context.report({
          loc: property.loc,
          messageId,
          fix: (fixer) =>
            fixer.replaceText(node.right, context.sourceCode.getText(object)),
        });
      },
    };
  },
});
