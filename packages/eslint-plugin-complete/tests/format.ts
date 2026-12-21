import { equal } from "node:assert/strict";
import { formatText } from "../src/format.js";

const FORMAT_TEST_MAX_LENGTH = 100;

export function testFormatText(
  text: string,
  expectedFormattedText?: string,
  trim = true,
): void {
  expectedFormattedText ??= text;

  if (trim) {
    text = text.trim();
    expectedFormattedText = expectedFormattedText.trim();
  }

  const formattedText = formatText(text, FORMAT_TEST_MAX_LENGTH);
  equal(formattedText, expectedFormattedText);
}
