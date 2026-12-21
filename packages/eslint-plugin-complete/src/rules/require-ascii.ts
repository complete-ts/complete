import { createRule } from "../utils.js";

type Options = [
  {
    whitelist?: string[];
  },
];

type MessageIds = "onlyASCII";

export const requireAscii = createRule<Options, MessageIds>({
  name: "require-ascii",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires code and comments to only contain ASCII characters",
      recommended: true,
      requiresTypeChecking: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          whitelist: {
            type: "array",
            items: {
              type: "string",
            },
            description: "An array of allowed non-ASCII characters.",
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ whitelist: [] }],
    messages: {
      onlyASCII: "Non-ASCII character of {{ character }} is forbidden.",
    },
  },
  create(context, [options]) {
    const { whitelist = [] } = options;
    const whitelistSet = new Set(whitelist);

    return {
      Program(node) {
        const text = context.sourceCode.getText();
        const nonAsciiRegex = /\P{ASCII}/gv;
        for (const match of text.matchAll(nonAsciiRegex)) {
          const character = match[0];
          if (whitelistSet.has(character)) {
            continue;
          }

          context.report({
            node,
            messageId: "onlyASCII",
            data: {
              character,
            },
            loc: context.sourceCode.getLocFromIndex(match.index),
          });
        }
      },
    };
  },
});
