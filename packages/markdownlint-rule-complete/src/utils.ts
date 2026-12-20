import type { MarkdownItToken } from "markdownlint";

type MarkdownItChildToken = NonNullable<MarkdownItToken["children"]>[number];

/** Yields every child token of every "inline" token, along with its parent and next sibling. */
export function* iterateInlineChildren(
  tokens: readonly MarkdownItToken[],
): Generator<{
  readonly parent: MarkdownItToken;
  readonly child: MarkdownItChildToken;
  readonly nextSibling: MarkdownItChildToken | undefined;
}> {
  for (const parent of tokens) {
    const { children } = parent;
    if (children === null || parent.type !== "inline") {
      continue;
    }

    let nextIndex = 1;
    for (const child of children) {
      yield {
        parent,
        child,
        nextSibling: children[nextIndex],
      };
      nextIndex++;
    }
  }
}

export function countNewlines(text: string): number {
  return (text.match(/\n/gv) ?? []).length;
}

export function getChildLineNumber(
  parent: MarkdownItToken,
  child: MarkdownItChildToken,
): number {
  return child.lineNumber > 0 ? child.lineNumber : parent.lineNumber;
}
