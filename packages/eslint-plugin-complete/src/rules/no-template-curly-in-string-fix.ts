/**
 * This rule is slightly modified from the original ESLint version:
 * https://github.com/eslint/eslint/blob/main/lib/rules/no-template-curly-in-string.js
 */

import { createRule } from "../utils.js";

const ERRONEOUS_TEMPLATE_STRING_REGEX = /\$\{[^\}]+\}/v;

export const noTemplateCurlyInStringFix = createRule({
  name: "no-template-curly-in-string-fix",
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallows template literal placeholder syntax in regular strings (and automatically fixes)",
      recommended: true,
      requiresTypeChecking: false,
    },
    fixable: "code",
    schema: [],
    messages: {
      unexpectedTemplateExpression: "Unexpected template string expression.",
    },
  },
  create: (context) => ({
    Literal(node) {
      if (
        typeof node.value === "string"
        && ERRONEOUS_TEMPLATE_STRING_REGEX.test(node.value)
      ) {
        context.report({
          node,
          messageId: "unexpectedTemplateExpression",
          fix: (fixer) =>
            fixer.replaceText(node, getTemplateLiteralText(node.raw)),
        });
      }
    },
  }),
});

function getTemplateLiteralText(stringLiteralRaw: string): string {
  const quote = stringLiteralRaw.slice(0, 1);
  const escapedQuote = `\\${quote}`;
  const text = stringLiteralRaw.slice(1, -1).replaceAll(/\\.|`/gsv, (match) => {
    if (match === "`") {
      return "\\`";
    }

    return match === escapedQuote ? quote : match;
  });

  return `\`${text}\``;
}
