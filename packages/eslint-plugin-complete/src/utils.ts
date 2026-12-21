import type { TSESTree } from "@typescript-eslint/utils";
import {
  AST_NODE_TYPES,
  ASTUtils,
  ESLintUtils,
} from "@typescript-eslint/utils";
import { isFirstLetterCapitalized } from "./completeCommon.js";
import type { MyPluginDocs } from "./interfaces/MyPluginDocs.js";

/** A call like `foo.bar()`, but not `foo[bar]()` or `foo.#bar()`. */
// eslint-disable-next-line complete/type-declaration-immutability
interface StaticMemberCall {
  readonly callExpression: TSESTree.CallExpression;
  readonly object: TSESTree.Expression;
  readonly property: TSESTree.Identifier;
  readonly methodName: string;
}

/** Taken from ESLint: https://github.com/eslint/eslint/blob/main/lib/rules/max-len.js */
const URL_REGEXP = /[^#\/:?]:\/\/[^#?]/v;

export function areStringsEqualExcludingTrailingSpaces(
  string1: string,
  string2: string,
): boolean {
  const string1Lines = string1.split("\n");
  const string2Lines = string2.split("\n");

  if (string1Lines.length !== string2Lines.length) {
    return false;
  }

  // eslint-disable-next-line unicorn/no-for-loop
  for (let i = 0; i < string1Lines.length; i++) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const line1 = string1Lines[i]!;
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const line2 = string2Lines[i]!;

    if (line1.trimEnd() !== line2.trimEnd()) {
      return false;
    }
  }

  return true;
}

/** @see https://typescript-eslint.io/developers/custom-rules#extra-rule-docs-types */
// eslint-disable-next-line new-cap
export const createRule = ESLintUtils.RuleCreator<MyPluginDocs>(
  (ruleName) =>
    `https://complete-ts.github.io/eslint-plugin-complete/rules/${ruleName}`,
);

/** Gets the declarators of a `const` declaration whose names begin with a capital letter. */
export function getCapitalizedConstDeclarators(
  node: TSESTree.VariableDeclaration,
): readonly TSESTree.VariableDeclarator[] {
  return node.kind === "const"
    ? node.declarations.filter(
        (declaration) =>
          declaration.id.type === AST_NODE_TYPES.Identifier
          && isFirstLetterCapitalized(declaration.id.name),
      )
    : [];
}

/**
 * Matches a `for-of` loop over the result of a method call with no arguments, like
 * `for (const x of foo.bar())`. Optional chaining is allowed.
 */
export function getForOfMethodCall(
  node: TSESTree.ForOfStatement,
): StaticMemberCall | undefined {
  const right =
    node.right.type === AST_NODE_TYPES.ChainExpression
      ? node.right.expression
      : node.right;
  const staticMemberCall = getStaticMemberCall(right);
  return staticMemberCall !== undefined
    && staticMemberCall.callExpression.arguments.length === 0
    ? staticMemberCall
    : undefined;
}

/**
 * From: https://stackoverflow.com/questions/13627308/add-st-nd-rd-and-th-ordinal-suffix-to-a-number
 */
export function getOrdinalSuffix(i: number): string {
  const j = i % 10;
  const k = i % 100;
  if (j === 1 && k !== 11) {
    return `${i}st`;
  }
  if (j === 2 && k !== 12) {
    return `${i}nd`;
  }
  return j === 3 && k !== 13 ? `${i}rd` : `${i}th`;
}

export function getParentFunction(
  node: TSESTree.Node,
):
  | TSESTree.ArrowFunctionExpression
  | TSESTree.FunctionDeclarationWithName
  | TSESTree.FunctionDeclarationWithOptionalName
  | TSESTree.FunctionExpression
  | undefined {
  let parent: TSESTree.Node | undefined = node;

  while (parent !== undefined) {
    parent = parent.parent; // eslint-disable-line @typescript-eslint/prefer-destructuring

    if (ASTUtils.isFunction(parent)) {
      return parent;
    }
  }

  return undefined;
}

/** Gets the name of a non-computed property key, such as "foo" for `{ foo: 1 }`. */
export function getPropertyName(
  property: TSESTree.Property,
  includeNumericKeys = false,
): string | undefined {
  if (property.computed) {
    return undefined;
  }

  const { key } = property;
  switch (key.type) {
    case AST_NODE_TYPES.Identifier: {
      return key.name;
    }

    case AST_NODE_TYPES.Literal: {
      if (typeof key.value === "string") {
        return key.value;
      }

      return includeNumericKeys && typeof key.value === "number"
        ? String(key.value)
        : undefined;
    }
  }
}

/**
 * Matches `foo.bar()`. If `objectName` is provided, the object must be an identifier with that
 * name.
 */
export function getStaticMemberCall(
  node: TSESTree.Node,
  objectName?: string,
): StaticMemberCall | undefined {
  if (node.type !== AST_NODE_TYPES.CallExpression) {
    return undefined;
  }

  const { callee } = node;
  if (
    callee.type !== AST_NODE_TYPES.MemberExpression
    || callee.computed
    || callee.property.type !== AST_NODE_TYPES.Identifier
  ) {
    return undefined;
  }

  if (
    objectName !== undefined
    && (callee.object.type !== AST_NODE_TYPES.Identifier
      || callee.object.name !== objectName)
  ) {
    return undefined;
  }

  return {
    callExpression: node,
    object: callee.object,
    property: callee.property,
    methodName: callee.property.name,
  };
}

export function hasURL(text: string): boolean {
  return URL_REGEXP.test(text);
}
