/**
 * Helper functions that have to do with strings.
 *
 * @module
 */

import type { SemanticVersion } from "../interfaces/SemanticVersion.js";
import { assertDefined } from "./assert.js";
import { parseIntSafe } from "./utils.js";

// When regular expressions are located at the root instead of inside the function, the functions
// are tested to perform 11% faster. However, since the global flag makes a regex stateful, care has
// to be taken to ensure that regexes used for validation do not use the global flag. Otherwise,
// they will return inconsistent results due to the `lastIndex` property persisting between calls.

/** We use a "*" instead of a "+" so that an empty string will match. */
const ASCII_REGEX = /^\p{ASCII}*$/v;

const DIACRITIC_REGEX = /\p{Diacritic}/v;
const FIRST_LETTER_CAPITALIZED_REGEX = /^\p{Lu}/v;

/**
 * - We can't use `/\p{Emoji}/v` because it has a false positive on "#" characters.
 * - We can't use `/\p{Extended_Pictographic}/v` because it has a false negative on keycap emojis.
 */
const EMOJI_REGEX = /\p{Extended_Pictographic}|[#*0-9]\u{FE0F}?\u{20E3}/v;

const NON_PRINTABLE_EXCEPT_NEWLINE_AND_TAB_GLOBAL_REGEX = /[\p{C}--[\t\n]]/gv;
const KEBAB_CASE_REGEX = /^[\da-z]+(?:-[\da-z]+)*$/v;
const SEMANTIC_VERSION_PREFIX_REGEX =
  /^v*(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)/v;
const SEMANTIC_VERSION_STRICT_REGEX =
  /^v?\d+\.\d+\.\d+(?:-[\d\-.A-Za-z]+)?(?:\+[\d\-.A-Za-z]+)?$/v;
const WHITESPACE_REGEX = /\s/v;
const WHITESPACE_GLOBAL_REGEX = /\s/gv;
const TITLE_CASE_BOUNDARY_REGEX = /(?<=[\da-z])(?=[A-Z])/gv;
const UPPERCASE_REGEX = /^[A-Z]*$/v;
const LOWERCASE_REGEX = /^[a-z]*$/v;

/** Helper function to capitalize the first letter of a string. */
export function capitalizeFirstLetter(string: string): string {
  if (string === "") {
    return string;
  }

  const firstCharacter = string.charAt(0);
  const capitalizedFirstLetter = firstCharacter.toUpperCase();
  const restOfString = string.slice(1);

  return `${capitalizedFirstLetter}${restOfString}`;
}

/**
 * Helper function to replace all of the ampersands, less than signs, greater than signs, double
 * quotes, and single quotes in a string with the escaped counterparts. For example, `<` will be
 * replaced with `&lt;`.
 */
export function escapeHTMLCharacters(string: string): string {
  return string
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/**
 * Helper function to get the number of consecutive diacritics in a string.
 *
 * This is useful for sanitization purposes, since many subsequent diacritics can be a sign of a
 * malicious string.
 */
export function getNumConsecutiveDiacritics(string: string): number {
  // First, normalize with Normalization Form Canonical Decomposition (NFD) so that diacritics are
  // separated from other characters:
  // https://en.wikipedia.org/wiki/Unicode_equivalence
  const normalizedString = string.normalize("NFD");

  let numConsecutiveDiacritic = 0;
  let maxConsecutiveDiacritic = 0;

  for (const character of normalizedString) {
    if (hasDiacritic(character)) {
      numConsecutiveDiacritic++;
      if (numConsecutiveDiacritic > maxConsecutiveDiacritic) {
        maxConsecutiveDiacritic = numConsecutiveDiacritic;
      }
    } else {
      numConsecutiveDiacritic = 0;
    }
  }

  return maxConsecutiveDiacritic;
}

/** Helper function to check if a string has one or more diacritics in it. */
export function hasDiacritic(string: string): boolean {
  // First, normalize with Normalization Form Canonical Decomposition (NFD) so that diacritics are
  // separated from other characters:
  // https://en.wikipedia.org/wiki/Unicode_equivalence
  const normalizedString = string.normalize("NFD");

  return DIACRITIC_REGEX.test(normalizedString);
}

/**
 * Helper function to check if a string has one or more emoji in it.
 *
 * Under the hood, this uses the same regex check as the Zod library.
 */
export function hasEmoji(string: string): boolean {
  return EMOJI_REGEX.test(string);
}

/** From: https://stackoverflow.com/questions/1731190/check-if-a-string-has-white-space */
export function hasWhitespace(string: string): boolean {
  return WHITESPACE_REGEX.test(string);
}

/** Helper function to determine if a string only contains ASCII characters. */
export function isASCII(str: string): boolean {
  return ASCII_REGEX.test(str);
}

/**
 * From:
 * https://stackoverflow.com/questions/8334606/check-if-first-letter-of-word-is-a-capital-letter
 */
export function isFirstLetterCapitalized(string: string): boolean {
  return FIRST_LETTER_CAPITALIZED_REGEX.test(string);
}

/**
 * "kebab-case" is the naming style of using all lowercase and hyphens, like "foo-bar".
 *
 * An empty string is not considered to be kebab-case.
 */
export function isKebabCase(string: string): boolean {
  return KEBAB_CASE_REGEX.test(string);
}

/** Helper function to test if a string contains only lowercase ASCII letters (a through z). */
export function isLowerCase(string: string): boolean {
  return LOWERCASE_REGEX.test(string);
}

/**
 * Helper function to check if a given string is a valid Semantic Version, like "1.2.3", "v1.2.3",
 * "1.2.3-beta.1", or "1.2.3+build.5". The entire string must match.
 *
 * @see https://semver.org/
 */
export function isSemanticVersion(versionString: string): boolean {
  return SEMANTIC_VERSION_STRICT_REGEX.test(versionString);
}

/** Helper function to test if a string contains only uppercase ASCII letters (A through Z). */
export function isUpperCase(string: string): boolean {
  return UPPERCASE_REGEX.test(string);
}

/** Helper function to convert a string from kebab-case to camelCase. */
export function kebabCaseToCamelCase(string: string): string {
  return string.replaceAll(/-./gv, (match) => {
    const firstLetterOfWord = match.at(1);
    return firstLetterOfWord === undefined
      ? ""
      : firstLetterOfWord.toUpperCase();
  });
}

/** Helper function to convert a string from kebab-case to PascalCase. */
export function kebabCaseToPascalCase(string: string): string {
  const camelCase = kebabCaseToCamelCase(string);
  return capitalizeFirstLetter(camelCase);
}

/**
 * Helper function to normalize a string. Specifically, this performs the following steps:
 *
 * - Normalizes all newlines to "\n".
 * - Removes any non-printable characters other than newlines and tabs, if any.
 * - Normalizes all spaces to " ".
 * - Removes leading/trailing whitespace.
 *
 * @see
 * https://stackoverflow.com/questions/11598786/how-to-replace-non-printable-unicode-characters-javascript
 */
export function normalizeString(string: string): string {
  let sanitizedString = string;

  // Normalize newlines.
  sanitizedString = sanitizedString.replaceAll("\r\n", "\n");
  sanitizedString = sanitizedString.replaceAll("\r", "\n");
  sanitizedString = sanitizedString.replaceAll(/\p{Zl}/gv, "\n");
  sanitizedString = sanitizedString.replaceAll(/\p{Zp}/gv, "\n");

  sanitizedString = sanitizedString.replaceAll(
    NON_PRINTABLE_EXCEPT_NEWLINE_AND_TAB_GLOBAL_REGEX,
    "",
  );

  // Normalize spaces.
  sanitizedString = sanitizedString.replaceAll(/\p{Zs}/gv, " ");

  // Remove leading/trailing whitespace.
  sanitizedString = sanitizedString.trim();

  return sanitizedString;
}

/**
 * Helper function to parse a Semantic Versioning string into its individual constituents. Returns
 * undefined if the submitted string was not a proper Semantic Version.
 *
 * @see https://semver.org/
 */
export function parseSemanticVersion(
  versionString: string,
): SemanticVersion | undefined {
  const match = SEMANTIC_VERSION_PREFIX_REGEX.exec(versionString);
  if (match === null || match.groups === undefined) {
    return undefined;
  }

  const { major, minor, patch } = match.groups;
  if (major === undefined || minor === undefined || patch === undefined) {
    return undefined;
  }

  const majorVersion = parseIntSafe(major);
  const minorVersion = parseIntSafe(minor);
  const patchVersion = parseIntSafe(patch);

  if (
    majorVersion === undefined
    || minorVersion === undefined
    || patchVersion === undefined
  ) {
    return undefined;
  }

  return {
    majorVersion,
    minorVersion,
    patchVersion,
  };
}

/**
 * Helper function to remove lines from a multi-line string. This function looks for a "-start" and
 * a "-end" suffix after the marker. Lines with markets will be completely removed from the output.
 *
 * For example, by using a marker of "@foo":
 *
 * ```txt
 * line1
 * # @foo-start
 * line2
 * line3
 * # @foo-end
 * line4
 * ```
 *
 * Would return:
 *
 * ```txt
 * line1
 * line4
 * ```
 */
export function removeLinesBetweenMarkers(
  string: string,
  marker: string,
): string {
  const lines = string.split("\n");
  const newLines: string[] = [];

  let skippingLines = false;

  for (const line of lines) {
    if (line.includes(`${marker}-start`)) {
      skippingLines = true;
      continue;
    }

    if (line.includes(`${marker}-end`)) {
      skippingLines = false;
      continue;
    }

    if (!skippingLines) {
      newLines.push(line);
    }
  }

  return newLines.join("\n");
}

/** Helper function to remove lines from a multi-line string matching a certain other string. */
export function removeLinesMatching(string: string, match: string): string {
  const lines = string.split("\n");
  const newLines = lines.filter((line) => !line.includes(match));
  return newLines.join("\n");
}

/**
 * Helper function to remove all non-printable characters from a string.
 *
 * @see
 * https://stackoverflow.com/questions/11598786/how-to-replace-non-printable-unicode-characters-javascript
 */
export function removeNonPrintableCharacters(string: string): string {
  return string.replaceAll(/\p{C}/gv, "");
}

/** Helper function to remove all whitespace characters from a string. */
export function removeWhitespace(string: string): string {
  return string.replaceAll(WHITESPACE_GLOBAL_REGEX, "");
}

/**
 * Helper function to check if a semantic version is equal to or greater than a second semantic
 * version.
 *
 * @throws If either the version or minimum version are not valid semantic versions.
 */
export function satisfiesSemanticVersion(
  version: string,
  minimumVersion: string,
): boolean {
  const semanticVersion = parseSemanticVersion(version);
  assertDefined(
    semanticVersion,
    `The following version is not a semantic version: ${version}`,
  );

  const { majorVersion, minorVersion, patchVersion } = semanticVersion;

  const minimumSemanticVersion = parseSemanticVersion(minimumVersion);
  assertDefined(
    minimumSemanticVersion,
    `The following minimum version is not a semantic version: ${minimumVersion}`,
  );

  const {
    majorVersion: minimumMajorVersion,
    minorVersion: minimumMinorVersion,
    patchVersion: minimumPatchVersion,
  } = minimumSemanticVersion;

  return (
    majorVersion > minimumMajorVersion
    || (majorVersion === minimumMajorVersion
      && (minorVersion > minimumMinorVersion
        || (minorVersion === minimumMinorVersion
          && patchVersion >= minimumPatchVersion)))
  );
}

/**
 * Helper function to set the content between two HTML comments.
 *
 * For example, if the string has two lines containing "<!-- RULES_TABLE -->" and "<!-- /RULES_TABLE
 * -->", then you would call this function with a marker name of "RULES_TABLE".
 *
 * @returns The modified string.
 * @throws If either marker cannot be found or if the starting marker is after the ending marker.
 */
export function setContentInsideHTMLMarker(
  original: string,
  text: string,
  markerName: string,
): string {
  const markerStart = `<!-- ${markerName} -->`;
  const markerEnd = `<!-- /${markerName} -->`;

  const markerStartIndex = original.indexOf(markerStart);
  if (markerStartIndex === -1) {
    throw new Error(`Failed to find the marker: ${markerStart}`);
  }

  const markerEndIndex = original.indexOf(markerEnd);
  if (markerEndIndex === -1) {
    throw new Error(`Failed to find the marker: ${markerEnd}`);
  }

  if (markerStartIndex > markerEndIndex) {
    throw new Error(
      `The starting marker of "${markerStart}" was found after the ending marker of "${markerEnd}".`,
    );
  }

  const content = text === "" ? "\n" : `\n${text}\n`;
  const before = original.slice(0, markerStartIndex + markerStart.length);
  const after = original.slice(markerEndIndex);

  return before + content + after;
}

/** Helper function to convert a string from TitleCase (PascalCase) to kebab-case. */
export function titleCaseToKebabCase(string: string): string {
  return string
    .replaceAll(TITLE_CASE_BOUNDARY_REGEX, "-")
    .replaceAll(/ +/gv, "-")
    .toLowerCase();
}

/**
 * Helper function to trim a prefix from a string, if it exists. Returns the trimmed string.
 *
 * @param string The string to trim.
 * @param prefix The prefix to trim.
 * @param trimAll Whether to remove multiple instances of the prefix, if they exist.
 */
export function trimPrefix(
  string: string,
  prefix: string,
  trimAll = false,
): string {
  if (trimAll && prefix !== "") {
    let trimmedString = string;
    while (trimmedString.startsWith(prefix)) {
      trimmedString = trimmedString.slice(prefix.length);
    }

    return trimmedString;
  }

  return string.startsWith(prefix) ? string.slice(prefix.length) : string;
}

/** Helper function to trim a suffix from a string, if it exists. Returns the trimmed string. */
export function trimSuffix(string: string, suffix: string): string {
  if (!string.endsWith(suffix)) {
    return string;
  }

  const endCharacter = string.length - suffix.length;
  return string.slice(0, endCharacter);
}

/**
 * Helper function to truncate a string to a maximum length. If the length of the string is less
 * than or equal to the provided maximum length, the string will be returned unmodified.
 */
export function truncateString(string: string, maxLength: number): string {
  return string.length <= maxLength ? string : string.slice(0, maxLength);
}
