import { getJSDocComments, getTextFromJSDocComment } from "../jsdoc.js";
import { createRule } from "../utils.js";

export const jsdocCodeBlockLanguage = createRule({
  name: "jsdoc-code-block-language",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires a language specification for every JSDoc code block",
      recommended: true,
      requiresTypeChecking: false,
    },
    schema: [],
    messages: {
      noLanguage: "You must specify a language for the code block.",
    },
  },
  create: (context) => ({
    Program() {
      for (const comment of getJSDocComments(context.sourceCode)) {
        const text = getTextFromJSDocComment(comment.value);
        const lines = text.split("\n");

        // We only want to match the opening backticks of a code block.
        let insideCodeBlock = false;
        for (const [i, line] of lines.entries()) {
          if (line.includes("```")) {
            insideCodeBlock = !insideCodeBlock;
          }

          // Ignore the second "```" that closes a code block.
          if (!insideCodeBlock || !line.endsWith("```")) {
            continue;
          }

          const nextLine = comment.loc.start.line + i + 1;

          const start = {
            line: nextLine,
            column:
              comment.loc.start.column + " * ".length + line.indexOf("```"),
          };
          const end = {
            line: nextLine + 1,
            column: 0,
          };

          context.report({
            loc: {
              start,
              end,
            },
            messageId: "noLanguage",
          });
        }
      }
    },
  }),
});
