/**
 * A description of the kind of list that is currently being iterated over. For example, the
 * following text is a list:
 *
 * ```txt
 * 1. Apple
 * 2. Banana
 * 3. Pear
 * ```
 */
export interface List {
  readonly kind: ListKind;

  /** The size of the whitespace prior to the marker. For example, " 1. Foo" would be 2. */
  readonly numLeadingSpaces: number;

  /**
   * The size of the characters that make up the bullet point.
   * e.g., "1. Foo" would be 3.
   */
  readonly markerSize: number;

  /**
   * The contents of JSDoc tag header, if any.
   * e.g., "@param foo This is foo." would be "@param foo".
   */
  readonly jsDocTagName?: string;
}

export enum ListKind {
  Hyphen = "Hyphen",
  NumberParentheses = "NumberParentheses",
  NumberPeriod = "NumberPeriod",
  JSDocTag = "JSDocTag",
}

/**
 * Gets the list that the line is an element of, if any, along with the list that the subsequent
 * lines are inside of.
 */
export function advanceList(
  line: string,
  previousLine: string | undefined,
  insideList: List | undefined,
): { readonly list: List | undefined; readonly insideList: List | undefined } {
  const previousLineWasBlank =
    previousLine === undefined || previousLine.trim() === "";
  const previousLineEndedInColon =
    previousLine !== undefined && previousLine.trimEnd().endsWith(":");
  const list = getAdjustedList(
    line,
    previousLineWasBlank,
    previousLineEndedInColon,
    insideList,
  );

  return {
    list,
    insideList: reachedNewList(insideList, list) ? list : insideList,
  };
}

/**
 * When using the `getList` function, the returned list may not be accurate if this is a line that
 * is continuing from the previous line. For example:
 *
 * ```txt
 * This method will crash the game if you provide it an invalid number, such as 10000000000000000 or
 * 43. (Using 0 will not cause a crash.)
 * ```
 *
 * Here, "43. " is incorrectly interpreted as the beginning of a list. In order to work around this
 * problem, use the `getAdjustedList` function instead.
 */
function getAdjustedList(
  line: string,
  previousLineWasBlank: boolean,
  previousLineEndedInColon: boolean,
  insideList: List | undefined,
): List | undefined {
  const list = getList(line);
  if (list === undefined) {
    return undefined;
  }

  switch (list.kind) {
    case ListKind.Hyphen: {
      return list;
    }

    case ListKind.NumberPeriod:
    case ListKind.NumberParentheses: {
      // If we are already inside of a numbered list, or if the previous line had a colon, then do
      // not require blank lines in between the bullets.
      if (previousLineEndedInColon || list.kind === insideList?.kind) {
        return list;
      }

      // Otherwise, only interpret this as a bulleted list if the previous line was blank.
      return previousLineWasBlank ? list : undefined;
    }

    case ListKind.JSDocTag: {
      return list;
    }
  }
}

function getList(line: string): List | undefined {
  const originalLength = line.length;
  line = line.trimStart();
  const trimmedLength = line.length;
  const numLeadingSpaces = originalLength - trimmedLength;

  // e.g., "- A bullet point can start with a hyphen."
  if (line.startsWith("- ")) {
    return {
      kind: ListKind.Hyphen,
      numLeadingSpaces,
      markerSize: "- ".length,
    };
  }

  /** e.g., "1. A bullet point can start with a number and a period." */
  const numberPeriodMatch = /^(?<listNumber>\d+)\. /v.exec(line);
  if (
    numberPeriodMatch !== null
    && numberPeriodMatch.groups !== undefined
    && numberPeriodMatch.groups["listNumber"] !== undefined
    && numberPeriodMatch.groups["listNumber"] !== "0"
  ) {
    return {
      kind: ListKind.NumberPeriod,
      numLeadingSpaces,
      markerSize: numberPeriodMatch.groups["listNumber"].length + ". ".length,
    };
  }

  /** e.g., "1) A bullet point can start with a number and a parentheses." */
  const numberParenthesesMatch = /^(?<listNumber>\d+)\) /v.exec(line);
  if (
    numberParenthesesMatch !== null
    && numberParenthesesMatch.groups !== undefined
    && numberParenthesesMatch.groups["listNumber"] !== undefined
    && numberParenthesesMatch.groups["listNumber"] !== "0"
  ) {
    return {
      kind: ListKind.NumberParentheses,
      numLeadingSpaces,
      markerSize:
        numberParenthesesMatch.groups["listNumber"].length + ") ".length,
    };
  }

  const jsDocTagName = getJSDocTagName(line);
  if (jsDocTagName !== undefined) {
    return {
      kind: ListKind.JSDocTag,
      numLeadingSpaces,
      markerSize: jsDocTagName.length + " ".length,
      jsDocTagName,
    };
  }

  return undefined;
}

/**
 * Returns a string containing the param header, if any. For example, "@returns Foo" would return
 * "@returns".
 *
 * For "@param" tags, the returned tag string will include the variable name, if any. For example,
 * "@param foo Foo" would return "@param foo".
 */
function getJSDocTagName(text: string): string | undefined {
  text = text.trimStart();

  if (!text.startsWith("@")) {
    return undefined;
  }

  const tagMatch = /^@(?<tagName>\w+)/v.exec(text);
  if (tagMatch === null || tagMatch.groups === undefined) {
    return undefined;
  }

  const { tagName } = tagMatch.groups;
  if (tagName === undefined) {
    return undefined;
  }

  // Specific JSDoc tags have words after them that should be part of the tag for indenting
  // purposes.
  if (tagName === "param") {
    const paramMatch = /^(?<tagWithVariableName>@\w+ \w+)/v.exec(text);
    if (paramMatch === null || paramMatch.groups === undefined) {
      return "@param";
    }

    const { tagWithVariableName = "@param" } = paramMatch.groups;
    return tagWithVariableName;
  }

  return `@${tagName}`;
}

/**
 * When iterating over lines of text, by default, we want to keep the existing list object, if any.
 */
function reachedNewList(
  insideList: List | undefined,
  list: List | undefined,
): boolean {
  return (
    list !== undefined
    && (insideList === undefined // Going from a non-list to list
      || insideList.numLeadingSpaces !== list.numLeadingSpaces // Going from a list to a sub-list
      || insideList.jsDocTagName !== list.jsDocTagName) // Going from a JSDoc to a different JSDoc tag
  );
}
