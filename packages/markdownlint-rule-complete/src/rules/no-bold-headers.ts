import { assertDefined, parseIntSafe } from "complete-common";
import type { Rule } from "markdownlint";

const noBoldHeaders: Rule = {
  names: ["no-bold-headers"],
  description: "Headers should not contain bolding.",
  tags: ["style"],
  parser: "markdownit",
  function: (params, onError) => {
    for (const [i, token] of params.parsers.markdownit.tokens.entries()) {
      if (token.type !== "heading_open") {
        continue;
      }

      const inlineToken = params.parsers.markdownit.tokens[i + 1];
      if (inlineToken === undefined || inlineToken.type !== "inline") {
        continue;
      }

      const { children } = inlineToken;
      if (
        children === null
        || children.every((child) => child.type !== "strong_open")
      ) {
        continue;
      }

      const levelString = token.tag.slice(1);
      const level = parseIntSafe(levelString);
      assertDefined(level, "Failed to parse the level.");
      const hashes = "#".repeat(level);
      const innerContent = children
        .map((child) => {
          if (child.type === "strong_open" || child.type === "strong_close") {
            return "";
          }
          if (child.type === "text") {
            return child.content;
          }
          if (child.type === "softbreak") {
            return " ";
          }
          return child.type === "code_inline"
            ? `${child.markup}${child.content}${child.markup}`
            : child.markup;
        })
        .join("");

      const line = params.lines[inlineToken.lineNumber - 1];
      if (line === undefined) {
        continue;
      }

      onError({
        lineNumber: inlineToken.lineNumber,
        fixInfo: {
          editColumn: 1,
          deleteCount: line.length,
          insertText: `${hashes} ${innerContent.trim()}`,
        },
      });

      // Underlined headers span multiple lines, so the subsequent text lines and the underline must
      // be removed after converting the header to the ATX style.
      const lastLineNumber = token.map?.[1];
      if (lastLineNumber === undefined) {
        continue;
      }

      for (
        let lineNumber = inlineToken.lineNumber + 1;
        lineNumber <= lastLineNumber;
        lineNumber++
      ) {
        onError({
          lineNumber,
          fixInfo: {
            deleteCount: -1,
          },
        });
      }
    }
  },
};

export default noBoldHeaders;
