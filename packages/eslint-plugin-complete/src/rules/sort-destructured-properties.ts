import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import {
  checkPropertyOrder,
  getDeclaredPropertyOrder,
} from "../sortProperties.js";
import { createRule, getPropertyName } from "../utils.js";

type Options = [];
type MessageIds = "incorrectOrder";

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
    const checker = parserServices.program.getTypeChecker();

    return {
      ObjectPattern(node) {
        const properties = node.properties.filter(
          (property) => property.type === AST_NODE_TYPES.Property,
        );
        const propertyNames = properties
          .map((property) => getPropertyName(property))
          .filter((propertyName) => propertyName !== undefined);
        const propertyOrder = getDeclaredPropertyOrder(
          checker,
          parserServices.getTypeAtLocation(node),
          propertyNames,
          parserServices.esTreeNodeToTSNodeMap.get(node),
        );

        if (propertyOrder.size === 0) {
          return;
        }

        checkPropertyOrder({
          context,
          properties,
          propertyOrder,
          messageId: "incorrectOrder",
          fixable: true,
          getSeparator: () => ", ",
        });
      },
    };
  },
});
