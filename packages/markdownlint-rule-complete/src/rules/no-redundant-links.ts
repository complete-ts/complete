import type { MarkdownItBaseToken, Rule } from "markdownlint";
import { getChildLineNumber, iterateInlineChildren } from "../utils.js";

const noRedundantLinks: Rule = {
  names: ["no-redundant-links"],
  description:
    "Redundant links should be avoided (link text is the same as the URL)",
  tags: ["links"],
  parser: "markdownit",
  function: (params, onError) => {
    for (const { parent, child, nextSibling } of iterateInlineChildren(
      params.parsers.markdownit.tokens,
    )) {
      if (child.type !== "link_open") {
        continue;
      }

      const href = getAttr(child, "href");
      if (
        nextSibling !== undefined
        && nextSibling.type === "text"
        && nextSibling.content === href
      ) {
        onError({
          lineNumber: getChildLineNumber(parent, child),
          detail: `Redundant link: [${href}](${href})`,
        });
      }
    }
  },
};

export default noRedundantLinks;

function getAttr(token: MarkdownItBaseToken, name: string): string | undefined {
  const attrs = token.attrs ?? [];
  for (const attr of attrs) {
    const key = attr[0];
    const value = attr[1];
    if (key === name) {
      return String(value);
    }
  }
  return undefined;
}
