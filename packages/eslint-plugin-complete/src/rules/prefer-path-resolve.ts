import { AST_NODE_TYPES } from "@typescript-eslint/utils";
import { createRule, getStaticMemberCall } from "../utils.js";

export const preferPathResolve = createRule({
  name: "prefer-path-resolve",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows the path.join method with a parent directory segment",
      recommended: true,
      requiresTypeChecking: false,
    },
    fixable: "code",
    schema: [],
    messages: {
      usePathResolve: 'Change "path.join" to "path.resolve".',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const staticMemberCall = getStaticMemberCall(node);
        if (
          staticMemberCall === undefined
          || staticMemberCall.object.type !== AST_NODE_TYPES.Identifier
          || staticMemberCall.object.name !== "path"
          || staticMemberCall.methodName !== "join"
        ) {
          return;
        }
        const { property } = staticMemberCall;

        // Check if any argument is "..".
        const hasParentDirectorySegment = node.arguments.some(
          (arg) => arg.type === AST_NODE_TYPES.Literal && arg.value === "..",
        );

        if (hasParentDirectorySegment) {
          context.report({
            node: property,
            messageId: "usePathResolve",
            fix: (fixer) => fixer.replaceText(property, "resolve"),
          });
        }
      },
    };
  },
});
