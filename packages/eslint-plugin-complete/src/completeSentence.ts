import type { TSESLint, TSESTree } from "@typescript-eslint/utils";
import { isEnumBlockLabel, isSpecialComment } from "./comments.js";
import type { List } from "./list.js";
import { getAdjustedList, reachedNewList } from "./list.js";
import { hasURL } from "./utils.js";

export type CompleteSentenceMessageIds =
  "doublePeriod" | "missingCapital" | "missingPeriod";

interface IncompleteSentence {
  readonly sentence: string;
  readonly messageId: CompleteSentenceMessageIds;
}

/**
 * From:
 * https://stackoverflow.com/questions/23571013/how-to-remove-url-from-a-string-completely-in-javascript
 */
const FULL_URL_REGEX = /(?:ftp|https?):\/\/[\S\n]+/gv;

/**
 * From:
 * https://stackoverflow.com/questions/11761563/javascript-regexp-for-splitting-text-into-sentences-and-keeping-the-delimiter
 */
const SENTENCE_REGEX =
  /(?=[\s\S])(?:\P{Sentence_Terminal}|\p{Sentence_Terminal}(?![\s\p{Close_Punctuation}\p{Final_Punctuation}"'`]))*(?:\p{Sentence_Terminal}+[\p{Close_Punctuation}\p{Final_Punctuation}"'`]*|$)/gvy;

const SENTENCE_SEPARATOR_IDENTIFIER = "___sentence_separator_identifier___";
const IN_LINE_CODE_IDENTIFIER = "___in_line_code_identifier___";
const LIST_ELEMENT_IDENTIFIER = "___list_element_identifier___";

const CODE_TAG_NAMES = ["example", "import"] as const;

/**
 * Reports every incomplete sentence in the text of a comment. If a sentence can be found in the
 * source code, only the sentence is reported instead of the whole comment.
 *
 * @param context The rule context.
 * @param text The text of the comment, without the comment markers.
 * @param range The range of the comment in the source code.
 * @param loc The location of the comment in the source code.
 */
export function reportIncompleteSentences(
  context: Readonly<TSESLint.RuleContext<CompleteSentenceMessageIds, []>>,
  text: string,
  range: readonly [start: number, end: number],
  loc: TSESTree.SourceLocation,
): void {
  const { sourceCode } = context;
  let searchStart = range[0];

  for (const incompleteSentence of getIncompleteSentences(text)) {
    const sentenceRange = findSentence(
      sourceCode.text,
      incompleteSentence.sentence,
      [searchStart, range[1]],
    );
    if (sentenceRange !== undefined) {
      searchStart = sentenceRange[1];
    }

    context.report({
      data: {
        sentence: incompleteSentence.sentence,
      },
      loc:
        sentenceRange === undefined
          ? loc
          : {
              end: sourceCode.getLocFromIndex(sentenceRange[1]),
              start: sourceCode.getLocFromIndex(sentenceRange[0]),
            },
      messageId: incompleteSentence.messageId,
    });
  }
}

export function getIncompleteSentences(
  text: string,
): readonly IncompleteSentence[] {
  const incompleteSentences: IncompleteSentence[] = [];

  const textBlocks = splitOnSpecialText(text);
  for (const textBlock of textBlocks) {
    // Handle text that "spills over" to the next line by simply converting all newlines to spaces.
    const squishedText = textBlock.replaceAll("\n", " ").trim();

    // Handling all edge cases for "e.g." or "i.e." is very difficult, since sometimes it is correct
    // to put a period after them, and sometimes not. Thus, ignore all text that contains them. Also
    // whitelist markdown links.
    if (
      squishedText.includes("e.g.")
      || squishedText.includes("e.g.,")
      || squishedText.includes("i.e.")
      || squishedText.includes("i.e.,")
      || squishedText.endsWith("](")
    ) {
      continue;
    }

    const sentences = getSentences(squishedText);
    const isLoneSentence = sentences.length === 1;
    for (const sentence of sentences) {
      const messageId = getIncompleteSentenceKind(sentence, isLoneSentence);
      if (messageId !== undefined) {
        incompleteSentences.push({
          sentence,
          messageId,
        });
      }
    }
  }

  return incompleteSentences;
}

/**
 * Before parsing a multi-line string to get the sentences, we first need to mutate the input to
 * handle some problematic situations.
 */
function splitOnSpecialText(text: string): readonly string[] {
  // Below, we avoid replacing certain things to an empty string because that can potentially cause
  // subsequent text to be considered to be part of the previous sentence.

  // Remove multi-line code blocks.
  text = text.replaceAll(/```[\s\S]*```/gv, SENTENCE_SEPARATOR_IDENTIFIER);

  // Remove example tag blocks and import tag blocks, since they contain code. A tag block might be
  // followed by another tag, so first look for that situation. Then, handle the situation where the
  // tag block is the final tag. (We use `[\s\S]` instead of `.` because the latter does not match a
  // new line.)
  for (const tagName of CODE_TAG_NAMES) {
    text = text.replaceAll(
      new RegExp(String.raw`@${tagName}[\s\S]*?@`, "gv"),
      `${SENTENCE_SEPARATOR_IDENTIFIER}@`,
    );
    text = text.replaceAll(
      new RegExp(String.raw`@${tagName}[\s\S]*`, "gv"),
      "",
    );
  }

  // Replace the link tags with the link text. Note that if we replace them with a sentence
  // separator instead, then the following sentence would fail: Get the name of a peripheral wrapped
  // with {@link peripheral.wrap}.
  // https://regex101.com/r/0u8hQG/1
  // https://jsdoc.app/tags-inline-link.html
  text = replaceInlineLinks(text);

  // Remove Markdown headers.
  text = text.replaceAll(
    /^\n[^\S\n\r\u{2028}\u{2029}]*#.*\n{2}/gmv,
    SENTENCE_SEPARATOR_IDENTIFIER,
  );
  if (text.trimStart().startsWith("#")) {
    // Also handle if the first line is a Markdown header.
    text = text.replace(
      /^[^\S\n\r\u{2028}\u{2029}]*#.*\n{2}/mv,
      SENTENCE_SEPARATOR_IDENTIFIER,
    );
  }

  // Remove pipes (which indicate a Markdown table).
  text = text.replaceAll("|", SENTENCE_SEPARATOR_IDENTIFIER);

  // Handle "blocks" indicated by a double newline. We don't want sentences to be parsed/combined
  // past blocks, so we manually insert a sentence separator.
  text = text.replaceAll("\n\n", `\n${SENTENCE_SEPARATOR_IDENTIFIER}\n`);

  // Handle quoted periods and question marks.
  // e.g., Please ignore the '.' character.
  // e.g., This text contains "???" in the middle.
  text = text.replaceAll(/(?<quote>["'])(?:\.+|\?+)\k<quote>/gv, "");

  const lines = text.split("\n");
  const newLines: string[] = [];
  let insideList: List | undefined;

  for (const [i, originalLine] of lines.entries()) {
    let line = originalLine;

    // Ignore "@type" JSDoc tags, since they contain a code type instead of English text.
    // https://jsdoc.app/tags-type.html
    line = line.replace(/^\s*@type .+$/v, SENTENCE_SEPARATOR_IDENTIFIER);

    // Remove any JSDoc tags. (But leave the descriptions following the tags, if any.) "@param" tags
    // are followed by variable names, which will not be part of the sentence.
    line = line.replace(
      /^\s*@param\s+(?:\{[^\}]+\}\s+)?\w+\s*/v,
      SENTENCE_SEPARATOR_IDENTIFIER,
    );
    line = line.replace(
      /^\s*@\S+\s+\{[^\}]+\}\s*/v,
      SENTENCE_SEPARATOR_IDENTIFIER,
    );
    // This is "\S+" instead of "\w+" because we need to match things like "@ts-expect-error".
    line = line.replace(/^\s*@\S+/v, SENTENCE_SEPARATOR_IDENTIFIER);

    // Replace any single-line code snippets with custom text. The custom text begins with an
    // underscore, which means that it will count towards the sentence starting with a capital
    // letter. (This is only relevant if the code block is the first word in the sentence.)
    line = line.replaceAll(/`.+`/gv, IN_LINE_CODE_IDENTIFIER);

    // Remove any URLs present in the string, as the periods will count as sentence terminators.
    // e.g., "This is my URL: https://stackoverflow."
    line = line.replaceAll(FULL_URL_REGEX, "");

    // Remove the periods from some common abbreviations so that they do not mess up the sentence
    // parsing.
    line = line.replaceAll(
      /\b(?<abbreviation>Dr|Jr|Mr|Mrs|Ms|Sr|St|etc)\.\s+/gv,
      "$<abbreviation>",
    );

    // Replace list bullet headers, since they are never part of a sentence. We also need to mark
    // that this sentence is a list element for the purposes of ignoring any incomplete sentences.
    // Doing this allows short lists like:
    // - apple
    // - banana
    const previousLine = lines[i - 1];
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
    if (reachedNewList(insideList, list)) {
      // Keep track that we have begun a list (or a new sub-list).
      insideList = list;
    }
    if (list !== undefined) {
      line = line.slice(list.markerSize);
      line = SENTENCE_SEPARATOR_IDENTIFIER + LIST_ELEMENT_IDENTIFIER + line;
    }

    // Split enum block labels.
    if (isEnumBlockLabel(line)) {
      line += SENTENCE_SEPARATOR_IDENTIFIER;
    }

    newLines.push(line);
  }

  const textBlocks = newLines.join("\n").split(SENTENCE_SEPARATOR_IDENTIFIER);

  return textBlocks.filter((textBlock) => !isEnumBlockLabel(textBlock));
}

function replaceInlineLinks(text: string): string {
  let replacedText = "";
  let index = 0;

  while (index < text.length) {
    const linkStart = text.indexOf("{@link ", index);
    if (linkStart === -1) {
      return replacedText + text.slice(index);
    }

    const linkEnd = text.indexOf("}", linkStart);
    if (linkEnd === -1) {
      return replacedText + text.slice(index);
    }

    const markdownLinkStart =
      text.at(linkStart - 1) === "]" ? text.lastIndexOf("[", linkStart) : -1;
    const replacementStart =
      markdownLinkStart === -1 ? linkStart : markdownLinkStart;
    const linkContent = text.slice(linkStart + "{@link ".length, linkEnd);
    const replacement =
      markdownLinkStart === -1
        ? getInlineLinkReplacement(linkContent)
        : text.slice(markdownLinkStart + 1, linkStart - 1);

    replacedText += text.slice(index, replacementStart) + replacement;
    index = linkEnd + 1;
  }

  return replacedText;
}

function getInlineLinkReplacement(linkContent: string): string {
  const pipeIndex = linkContent.indexOf("|");
  const spaceIndex = linkContent.indexOf(" ");
  let separatorIndex: number;
  if (pipeIndex === -1) {
    separatorIndex = spaceIndex;
  } else if (spaceIndex === -1) {
    separatorIndex = pipeIndex;
  } else {
    separatorIndex = Math.min(pipeIndex, spaceIndex);
  }

  if (separatorIndex === -1) {
    return linkContent;
  }

  const target = linkContent.slice(0, separatorIndex);
  const description = linkContent.slice(separatorIndex + 1);

  return description === "" ? target : description;
}

/**
 * Finds a sentence from `getIncompleteSentences` in the source code of its comment, so that a rule
 * can report the sentence instead of the whole comment. The sentence lost the comment markers and
 * the line breaks, so they can appear between any two words.
 *
 * @returns The range of the sentence in the source code, or undefined if the sentence was changed
 *          too much to find (such as when it contained a URL).
 */
function findSentence(
  sourceText: string,
  sentence: string,
  range: readonly [start: number, end: number],
): readonly [start: number, end: number] | undefined {
  const words = sentence
    .replaceAll(SENTENCE_SEPARATOR_IDENTIFIER, " ")
    .replaceAll(LIST_ELEMENT_IDENTIFIER, " ")
    .split(/\s+/v)
    .filter((word) => word !== "");
  if (words.length === 0) {
    return undefined;
  }

  const wordPatterns = words.map((word) =>
    word
      .split(IN_LINE_CODE_IDENTIFIER)
      .map((part) => escapeRegExp(part))
      // The code was matched with "`.+`" on one line.
      .join("`.+`"),
  );
  const separator = String.raw`[\s*\/]`;
  const pattern = `(?<=^|${separator})${wordPatterns.join(`${separator}+`)}`;
  const regExp = new RegExp(pattern, "gv");
  regExp.lastIndex = range[0];
  const match = regExp.exec(sourceText);
  if (match === null) {
    return undefined;
  }

  const end = match.index + match[0].length;
  return end <= range[1] ? [match.index, end] : undefined;
}

/** Escapes the characters that have a meaning in a regular expression outside of a class. */
function escapeRegExp(text: string): string {
  return text.replaceAll(/[$\(\)*+.\/?\[\\\]^\{\|\}]/gv, String.raw`\$&`);
}

export function getSentences(text: string): readonly string[] {
  const match = text.match(SENTENCE_REGEX);
  return match ?? [];
}

function getIncompleteSentenceKind(
  sentence: string,
  isLoneSentence: boolean,
): CompleteSentenceMessageIds | undefined {
  let text = sentence;

  // Trim the parentheses surrounding the sentence, if any.
  let textBeforeModifications: string;
  do {
    textBeforeModifications = text;
    text = text.trim();
    while (text.startsWith("(")) {
      text = text.slice(1).trimStart();
    }
    while (text.endsWith(")")) {
      text = text.slice(0, -1).trimEnd();
    }
  } while (text !== textBeforeModifications);

  // Ignore / whitelist some specific things.
  if (
    // Blank text.
    text === ""
    // Placeholder text.
    || text === "n/a"
    // Sentences that do not contain any letters.
    || !/[A-Za-z]/v.test(text)
    // Sentences with an arrow, like: "Alice --> Bob"
    || text.includes("-->")
    // Special comments.
    || isSpecialComment(text)
    // Dates.
    || isDate(text)
    // URLS.
    || hasURL(text)
    // Single JSDoc tags.
    || /^@\w+$/v.test(text)
    // Lists.
    || text.startsWith(LIST_ELEMENT_IDENTIFIER)
    // Code blocks.
    || text.includes("```")
    // Sentences that end with a number in parentheses (which indicates some kind of expression).
    // This must check the original text.
    || / \(\d+\)$/v.test(sentence.trimEnd())
  ) {
    return undefined;
  }

  // First, check for a double period.
  if (text.endsWith("..") && text.length >= 3) {
    const characterBeforePeriods = text.at(-3);
    if (characterBeforePeriods !== ".") {
      return "doublePeriod";
    }
  }

  if (
    isLoneSentence
    // Single words, double words, and triple words.
    && (/^\S+$/v.test(text)
      || /^\S+ \S+$/v.test(text)
      || /^\S+ \S+ \S+$/v.test(text))
  ) {
    return undefined;
  }

  if (/^[a-z]/v.test(text) && !isCapitalizedWordException(text)) {
    return "missingCapital";
  }

  if (
    // Allow normal end-of-line punctuation.
    !text.endsWith(".")
    && !text.endsWith("!")
    && !text.endsWith("?")
    // Allow ending with a period inside of a single quote or double quote, since it is implied that
    // this is a fully quoted sentence.
    && !text.endsWith('."')
    && !text.endsWith('!"')
    && !text.endsWith('?"')
    && !text.endsWith(".'")
    && !text.endsWith("!'")
    && !text.endsWith("?'")
    // Allow ending with a colon, since it is implied that there is an example of something on the
    // subsequent block.
    && !text.endsWith(":")
    // Allow ending with anything if there is a colon in the middle of the sentence, since it is
    // implied that this is an example of something.
    && !text.includes(": ")
  ) {
    return "missingPeriod";
  }

  return undefined;
}

const CAPITALIZED_WORD_EXCEPTIONS = [
  "iOS",
  "iPad",
  "iPhone",
  "iPod",
  "macOS",
  "tvOS",
  "visionOS",
  "watchOS",
] as const;

function isCapitalizedWordException(text: string): boolean {
  return CAPITALIZED_WORD_EXCEPTIONS.some((word) => text.startsWith(word));
}

/* eslint-disable perfectionist/sort-sets */
const MONTHS_SET: ReadonlySet<string> = new Set([
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]);
/* eslint-enable perfectionist/sort-sets */

function isDate(text: string) {
  const match = /^(?<month>[A-Za-z]+) \d+(?:nd|rd|st|th)(?:, \d+)?$/v.exec(
    text.trim(),
  );
  const month = match?.groups?.["month"];
  return month !== undefined && MONTHS_SET.has(month);
}
