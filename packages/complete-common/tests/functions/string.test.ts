/* eslint-disable complete/require-ascii */

import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { describe, test } from "node:test";
import {
  hasDiacritic,
  hasEmoji,
  isASCII,
  isKebabCase,
  isSemanticVersion,
  normalizeString,
  parseSemanticVersion,
  removeLinesBetweenMarkers,
  satisfiesSemanticVersion,
  setContentInsideHTMLMarker,
  titleCaseToKebabCase,
  trimPrefix,
  trimSuffix,
} from "../../src/functions/string.js";

describe("hasEmoji", () => {
  test("should return true for string with normal emoji", () => {
    equal(hasEmoji("Hello 😃 World"), true);
  });

  test("should return true for string with keycap emoji", () => {
    equal(hasEmoji("This is a keycap emoji: #️⃣"), true);
  });

  test("should return false for string without emoji", () => {
    equal(hasEmoji("Hello World"), false);
    equal(
      hasEmoji(`
# Some Markdown Title

This page is for people who like [cake](https://en.wikipedia.org/wiki/Cake).

- Run \`command cake\` to get cake.
- Run \`command pie\` to get pie.
      `),
      false,
    );
  });

  test("should handle empty string", () => {
    equal(hasEmoji(""), false);
  });

  test("should handle strings with only emoji", () => {
    equal(hasEmoji("😊"), true);
    equal(hasEmoji("🚀"), true);
  });
});

describe("hasDiacritic", () => {
  test("should return true for diacritic character", () => {
    equal(hasDiacritic("á"), true);
    equal(hasDiacritic("è"), true);
    equal(hasDiacritic("ô"), true);
  });

  test("should return false for non-diacritic character", () => {
    equal(hasDiacritic("A"), false);
    equal(hasDiacritic("1"), false);
    equal(hasDiacritic("!"), false);
  });

  test("should handle empty string", () => {
    equal(hasDiacritic(""), false);
  });
});

describe("isASCII", () => {
  test("should return true for ASCII strings", () => {
    equal(isASCII("Hello World"), true);
    equal(isASCII("1234567890"), true);
    equal(isASCII("!@#$%^&*()_+"), true);
    equal(isASCII(" \n\t\r"), true);
  });

  test("should return false for non-ASCII strings", () => {
    equal(isASCII("Hello World 😃"), false);
    equal(isASCII("á"), false);
    equal(isASCII("è"), false);
    equal(isASCII("ô"), false);
    equal(isASCII("😊"), false);
  });

  test("should handle empty string", () => {
    equal(isASCII(""), true);
  });
});

describe("isKebabCase", () => {
  test("should return true for valid kebab-case strings", () => {
    equal(isKebabCase("hello-world"), true);
    equal(isKebabCase("lowercase"), true);
    equal(isKebabCase("item-123-abc"), true);
    equal(isKebabCase("section-1a"), true);
    equal(isKebabCase("segment-1-2-3"), true);
    equal(isKebabCase("1-2-3"), true);
    equal(isKebabCase("12345"), true);
    equal(isKebabCase("fix-k8s"), true);
  });

  test("should return false for strings with uppercase letters", () => {
    equal(isKebabCase("HelloWorld"), false);
    equal(isKebabCase("helloWorld"), false);
    equal(isKebabCase("Hello-World"), false);
    equal(isKebabCase("kebab-Case"), false);
    equal(isKebabCase("HELLO-WORLD"), false);
    equal(isKebabCase("UPPERCASE"), false);
  });

  test("should return false for strings with spaces", () => {
    equal(isKebabCase("hello world"), false);
    equal(isKebabCase(" hello-world"), false);
    equal(isKebabCase("hello-world "), false);
    equal(isKebabCase("hello - world"), false);
  });

  test("should return false for strings with underscores", () => {
    equal(isKebabCase("hello_world"), false);
    equal(isKebabCase("snake_case_example"), false);
  });

  test("should return false for strings with consecutive hyphens", () => {
    equal(isKebabCase("hello--world"), false);
    equal(isKebabCase("a--b--c"), false);
  });

  test("should return false for strings starting or ending with a hyphen", () => {
    equal(isKebabCase("-hello-world"), false);
    equal(isKebabCase("hello-world-"), false);
    equal(isKebabCase("-start"), false);
    equal(isKebabCase("end-"), false);
    equal(isKebabCase("-"), false);
  });

  test("should return false for strings with special characters other than hyphens", () => {
    equal(isKebabCase("hello-world!"), false);
    equal(isKebabCase("test@example"), false);
    equal(isKebabCase("kebab$case"), false);
    equal(isKebabCase("has-#-symbol"), false);
    equal(isKebabCase("dot.case"), false);
    equal(isKebabCase("slash/case"), false);
  });

  test("should return false for mixed separators", () => {
    equal(isKebabCase("hello_world-foo"), false);
    equal(isKebabCase("hello-world_bar"), false);
  });

  test("should return false for an empty string", () => {
    equal(isKebabCase(""), false);
  });
});

describe("titleCaseToKebabCase", () => {
  test("should convert a single TitleCase word to lowercase", () => {
    equal(titleCaseToKebabCase("Foo"), "foo");
  });

  test("should convert two TitleCase words to kebab-case", () => {
    equal(titleCaseToKebabCase("FooBar"), "foo-bar");
  });

  test("should convert multiple TitleCase words to kebab-case", () => {
    equal(titleCaseToKebabCase("FooBarBaz"), "foo-bar-baz");
  });

  test("should handle an empty string", () => {
    equal(titleCaseToKebabCase(""), "");
  });

  test("should handle a string that is already lowercase", () => {
    equal(titleCaseToKebabCase("foo"), "foo");
  });

  test("should handle a string with digits", () => {
    equal(titleCaseToKebabCase("Foo2Bar"), "foo2-bar");
  });

  test("should handle spaces", () => {
    equal(titleCaseToKebabCase("Foo Bar"), "foo-bar");
  });

  test("should handle multiple spaces", () => {
    equal(titleCaseToKebabCase("Foo  Bar"), "foo-bar");
  });
});

describe("trimPrefix", () => {
  test(() => {
    equal(trimPrefix("foo", ""), "foo");
    equal(trimPrefix("foo", "f"), "oo");
    equal(trimPrefix("foo", "fo"), "o");
    equal(trimPrefix("foo", "foo"), "");
    equal(trimPrefix("foo", "foo1"), "foo");
  });

  test("trimAll", () => {
    equal(trimPrefix("***foo", "*", true), "foo");
    equal(trimPrefix("bar bar foo", "bar ", true), "foo");
    equal(trimPrefix("..foo", ".", true), "foo");
    equal(trimPrefix("foo", "", true), "foo");
  });
});

describe("trimSuffix", () => {
  test(() => {
    equal(trimSuffix("foo", ""), "foo");
    equal(trimSuffix("foo", "o"), "fo");
    equal(trimSuffix("foo", "oo"), "f");
    equal(trimSuffix("foo", "foo"), "");
    equal(trimSuffix("foo", "1foo"), "foo");
  });
});

describe("normalizeString", () => {
  const ZERO_WIDTH_SPACE = "\u{200B}";
  const NO_BREAK_SPACE = "\u{A0}";
  const EM_SPACE = "\u{2003}";
  const LINE_SEPARATOR = "\u{2028}";
  const PARAGRAPH_SEPARATOR = "\u{2029}";

  test("should remove leading and trailing whitespace", () => {
    equal(normalizeString("  foo  "), "foo");
  });

  test("should remove non-printable characters", () => {
    equal(normalizeString(`foo${ZERO_WIDTH_SPACE}bar`), "foobar");
  });

  test("should normalize spaces", () => {
    equal(
      normalizeString(`foo${NO_BREAK_SPACE}bar${EM_SPACE}baz`),
      "foo bar baz",
    );
  });

  test("should normalize line and paragraph separators to newlines", () => {
    equal(
      normalizeString(`foo${LINE_SEPARATOR}bar${PARAGRAPH_SEPARATOR}baz`),
      "foo\nbar\nbaz",
    );
  });

  test("should not modify a normal string", () => {
    equal(normalizeString("foo bar"), "foo bar");
  });

  test("should normalize Windows newlines", () => {
    equal(normalizeString("foo\r\nbar\r\nbaz"), "foo\nbar\nbaz");
  });

  test("should normalize carriage returns", () => {
    equal(normalizeString("foo\rbar"), "foo\nbar");
  });

  test("should keep newlines and tabs", () => {
    equal(normalizeString("foo\n\tbar"), "foo\n\tbar");
  });
});

describe("isSemanticVersion", () => {
  test("should return true for valid versions", () => {
    equal(isSemanticVersion("1.2.3"), true);
    equal(isSemanticVersion("v1.2.3"), true);
    equal(isSemanticVersion("10.20.30"), true);
    equal(isSemanticVersion("1.2.3-beta.1"), true);
    equal(isSemanticVersion("1.2.3-rc-1"), true);
    equal(isSemanticVersion("1.2.3+build.5"), true);
    equal(isSemanticVersion("1.2.3-beta.1+build.5"), true);
  });

  test("should return false for invalid versions", () => {
    equal(isSemanticVersion(""), false);
    equal(isSemanticVersion("1.2"), false);
    equal(isSemanticVersion("1.2.3.4"), false);
    equal(isSemanticVersion("vv1.2.3"), false);
    equal(isSemanticVersion("vvv1.2.3-garbage!!"), false);
    equal(isSemanticVersion("1.2.3-"), false);
    equal(isSemanticVersion("1.2.3 "), false);
    equal(isSemanticVersion("^1.2.3"), false);
    equal(isSemanticVersion("1.2.3_beta"), false);
  });
});

describe("parseSemanticVersion", () => {
  test("should parse a version", () => {
    deepStrictEqual(parseSemanticVersion("1.2.3"), {
      majorVersion: 1,
      minorVersion: 2,
      patchVersion: 3,
    });
  });

  test("should parse a version with a leading v", () => {
    deepStrictEqual(parseSemanticVersion("v10.20.30"), {
      majorVersion: 10,
      minorVersion: 20,
      patchVersion: 30,
    });
  });

  test("should parse a version with a prerelease suffix", () => {
    deepStrictEqual(parseSemanticVersion("1.2.3-dev.0"), {
      majorVersion: 1,
      minorVersion: 2,
      patchVersion: 3,
    });
  });

  test("should return undefined for invalid versions", () => {
    equal(parseSemanticVersion(""), undefined);
    equal(parseSemanticVersion("1.2"), undefined);
    equal(parseSemanticVersion("foo"), undefined);
    equal(parseSemanticVersion("a1.2.3"), undefined);
    equal(parseSemanticVersion("vv1.2.3"), undefined);
    equal(parseSemanticVersion("1.2.3garbage"), undefined);
  });
});

describe("satisfiesSemanticVersion", () => {
  test("should return true for equal versions", () => {
    equal(satisfiesSemanticVersion("1.2.3", "1.2.3"), true);
  });

  test("should return true for greater versions", () => {
    equal(satisfiesSemanticVersion("2.0.0", "1.9.9"), true);
    equal(satisfiesSemanticVersion("1.3.0", "1.2.9"), true);
    equal(satisfiesSemanticVersion("1.2.4", "1.2.3"), true);
  });

  test("should return false for lesser versions", () => {
    equal(satisfiesSemanticVersion("0.9.9", "1.0.0"), false);
    equal(satisfiesSemanticVersion("1.1.9", "1.2.0"), false);
    equal(satisfiesSemanticVersion("1.2.2", "1.2.3"), false);
  });

  test("should throw for invalid versions", () => {
    throws(() => satisfiesSemanticVersion("foo", "1.0.0"));
    throws(() => satisfiesSemanticVersion("1.0.0", "foo"));
  });
});

describe("removeLinesBetweenMarkers", () => {
  test("should remove the lines between the markers and the markers", () => {
    const string = [
      "line1",
      "# @foo-start",
      "line2",
      "line3",
      "# @foo-end",
      "line4",
    ].join("\n");
    equal(removeLinesBetweenMarkers(string, "@foo"), "line1\nline4");
  });

  test("should not modify a string without markers", () => {
    equal(removeLinesBetweenMarkers("line1\nline2", "@foo"), "line1\nline2");
  });

  test("should handle multiple marker blocks", () => {
    const string = [
      "a",
      "@foo-start",
      "b",
      "@foo-end",
      "c",
      "@foo-start",
      "d",
      "@foo-end",
      "e",
    ].join("\n");
    equal(removeLinesBetweenMarkers(string, "@foo"), "a\nc\ne");
  });
});

describe("setContentInsideHTMLMarker", () => {
  const original = "before\n<!-- FOO -->\nold\n<!-- /FOO -->\nafter";

  test("should replace the content between the markers", () => {
    equal(
      setContentInsideHTMLMarker(original, "new", "FOO"),
      "before\n<!-- FOO -->\nnew\n<!-- /FOO -->\nafter",
    );
  });

  test("should handle empty text", () => {
    equal(
      setContentInsideHTMLMarker(original, "", "FOO"),
      "before\n<!-- FOO -->\n<!-- /FOO -->\nafter",
    );
  });

  test("should throw if a marker is missing", () => {
    throws(() => setContentInsideHTMLMarker("<!-- FOO -->", "new", "FOO"));
    throws(() => setContentInsideHTMLMarker("<!-- /FOO -->", "new", "FOO"));
  });

  test("should throw if the markers are in the wrong order", () => {
    throws(() =>
      setContentInsideHTMLMarker("<!-- /FOO -->\n<!-- FOO -->", "new", "FOO"),
    );
  });
});
