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
  readonly range: TSESTree.Range;
  readonly loc: TSESTree.SourceLocation;
}

/**
 * Gets the blocks of leading line comments in the file. Blocks that only contain commented out
 * array elements are excluded.
 */
export function getLeadingLineCommentBlocks(
  sourceCode: Readonly<TSESLint.SourceCode>,
): readonly LeadingLineCommentBlock[] {
  const leadingLineComments = getLeadingLineComments(sourceCode);
  const commentBlocks = getCommentBlocks(leadingLineComments);
  return commentBlocks.filter(
    (commentBlock) =>
      !allCommentsInBlockAreCommentedOutArrayElements(commentBlock),
  );
}

function getLeadingLineComments(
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
function getCommentBlocks(
  comments: readonly TSESTree.Comment[],
): readonly LeadingLineCommentBlock[] {
  const commentGroups: Array<[TSESTree.Comment, ...TSESTree.Comment[]]> = [];

  for (const comment of comments) {
    const previousCommentGroup = commentGroups.at(-1);
    const previousComment = previousCommentGroup?.at(-1);

    if (
      previousCommentGroup !== undefined
      && previousComment !== undefined
      && continuesCommentBlock(previousComment, comment)
    ) {
      previousCommentGroup.push(comment);
    } else {
      commentGroups.push([comment]);
    }
  }

  return commentGroups.map((commentGroup) => {
    const firstComment = commentGroup[0];
    const lastComment = commentGroup.at(-1) ?? firstComment;

    return {
      loc: {
        end: lastComment.loc.end,
        start: firstComment.loc.start,
      },
      mergedText: commentGroup
        .map((comment) => getTextWithoutLeadingSpace(comment))
        .join("\n"),
      originalComments: commentGroup,
      range: [firstComment.range[0], lastComment.range[1]],
    };
  });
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
  previousComment: TSESTree.Comment,
  comment: TSESTree.Comment,
): boolean {
  return (
    comment.loc.start.line === previousComment.loc.start.line + 1
    && !isSeparatorLine(comment.value)
  );
}

function allCommentsInBlockAreCommentedOutArrayElements(
  commentBlock: LeadingLineCommentBlock,
): boolean {
  return commentBlock.originalComments.every((comment) =>
    /^\s*"[^"]*",\s*$/v.test(comment.value),
  );
}
