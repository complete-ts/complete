import type { TSESLint, TSESTree } from "@typescript-eslint/utils";
import { createRule } from "../utils.js";

export const noBlankLinesBetweenUncommentedProperties = createRule({
  name: "no-blank-lines-between-uncommented-properties",
  meta: {
    type: "layout",
    docs: {
      description:
        "Disallows blank lines between object properties without comments, in objects that use comments to separate properties",
      recommended: true,
      requiresTypeChecking: false,
    },
    fixable: "whitespace",
    schema: [],
    messages: {
      blankLine:
        "Remove the blank line, since neither of these properties has a comment and the previous property is on a single line.",
    },
  },
  create(context) {
    const { sourceCode } = context;

    return {
      ObjectExpression(node) {
        const commentedProperties = new Set(
          node.properties.filter((property) =>
            hasLeadingComment(sourceCode, property),
          ),
        );
        if (commentedProperties.size === 0) {
          return;
        }

        for (const [i, property] of node.properties.entries()) {
          const previousProperty = node.properties[i - 1];
          if (
            previousProperty === undefined
            || previousProperty.loc.start.line !== previousProperty.loc.end.line
            || commentedProperties.has(previousProperty)
            || commentedProperties.has(property)
          ) {
            continue;
          }

          const tokenBefore = sourceCode.getTokenBefore(property, {
            includeComments: true,
          });
          if (
            tokenBefore === null
            || property.loc.start.line - tokenBefore.loc.end.line < 2
          ) {
            continue;
          }

          context.report({
            loc: property.loc,
            messageId: "blankLine",
            fix: (fixer) =>
              fixer.replaceTextRange(
                [tokenBefore.range[1], property.range[0]],
                `\n${" ".repeat(property.loc.start.column)}`,
              ),
          });
        }
      },
    };
  },
});

/** A comment on the same line as the code before it is a trailing comment, so it does not count. */
function hasLeadingComment(
  sourceCode: Readonly<TSESLint.SourceCode>,
  property: TSESTree.ObjectLiteralElement,
): boolean {
  return sourceCode.getCommentsBefore(property).some((comment) => {
    const tokenBefore = sourceCode.getTokenBefore(comment, {
      includeComments: true,
    });
    return (
      tokenBefore === null || tokenBefore.loc.end.line < comment.loc.start.line
    );
  });
}
