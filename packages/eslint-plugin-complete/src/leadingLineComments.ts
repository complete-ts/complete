import type { TSESLint } from "@typescript-eslint/utils";
import { TSESTree } from "@typescript-eslint/utils";
import { isCommentOnOwnLine, isSeparatorLine } from "./comments.js";

/**
 * An object containing one or more contiguous leading line comments. For example:
 *
 * ```ts
 * // The first line of the block.
 * // The second line of the block.
 * ```
 */
// eslint-disable-next-line complete/type-declaration-immutability
interface LeadingLineCommentBlock {
  readonly mergedText: string;
  readonly originalComments: readonly TSESTree.Comment[];
  readonly firstComment: TSESTree.Comment;
  readonly lastComment: TSESTree.Comment;
}

export function getLeadingLineComments(
  sourceCode: Readonly<TSESLint.SourceCode>,
): readonly TSESTree.Comment[] {
  return sourceCode.getAllComments().filter(
    (comment) =>
      comment.type === TSESTree.AST_TOKEN_TYPES.Line // i.e., a "//" comment
      && comment.value.trim() !== ""
      && !comment.value.startsWith("/") // Filter out triple slash directives
      && isCommentOnOwnLine(sourceCode, comment),
  );
}

/**
 * Returns an array of grouped comments. For example, the following code would return an array of
 * three comment blocks:
 *
 * ```ts
 * // This is the first block.
 *
 * // This is the second block.
 * // We are still in the second block, because there has not been a newline separator yet.
 *
 * // This is the third block.
 * ```
 */
export function getCommentBlocks(
  comments: readonly TSESTree.Comment[],
): readonly LeadingLineCommentBlock[] {
  const commentBlocks: LeadingLineCommentBlock[] = [];

  for (const comment of comments) {
    const text = getTextWithoutLeadingSpace(comment);
    const previousCommentBlock = commentBlocks.at(-1);

    if (
      previousCommentBlock === undefined
      || !continuesCommentBlock(previousCommentBlock, comment)
    ) {
      commentBlocks.push({
        mergedText: text,
        originalComments: [comment],
        firstComment: comment,
        lastComment: comment,
      });
      continue;
    }

    commentBlocks[commentBlocks.length - 1] = {
      mergedText: `${previousCommentBlock.mergedText}\n${text}`,
      originalComments: [...previousCommentBlock.originalComments, comment],
      firstComment: previousCommentBlock.firstComment,
      lastComment: comment,
    };
  }

  return commentBlocks;
}

/**
 * Prettier changes `//Foo.` to `// Foo.`, so the value of a comment will almost always begin with a
 * space that is not part of the text.
 */
function getTextWithoutLeadingSpace(comment: TSESTree.Comment): string {
  return comment.value.startsWith(" ") ? comment.value.slice(1) : comment.value;
}

/** A comment on the next line continues the block, unless it is a "separator" line. */
function continuesCommentBlock(
  commentBlock: LeadingLineCommentBlock,
  comment: TSESTree.Comment,
): boolean {
  return (
    comment.loc.start.line === commentBlock.lastComment.loc.start.line + 1
    && !isSeparatorLine(comment.value)
  );
}

export function allCommentsInBlockAreCommentedOutArrayElements(
  commentBlock: LeadingLineCommentBlock,
): boolean {
  return commentBlock.originalComments.every((comment) =>
    /^\s*"[^"]*",\s*$/v.test(comment.value),
  );
}
