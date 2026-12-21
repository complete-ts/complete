/**
 * Helper functions for working with
 * [JSONC](https://code.visualstudio.com/docs/languages/json#_json-with-comments).
 *
 * @module
 */

import type { ParseError } from "jsonc-parser";
import { parse, printParseErrorCode } from "jsonc-parser";
import { readFile } from "./readWrite.js";

/**
 * Helper function to parse a file as
 * [JSONC](https://code.visualstudio.com/docs/languages/json#_json-with-comments).
 *
 * @throws If the file could not be parsed.
 */
export async function getJSONC(filePath: string): Promise<unknown> {
  const fileContents = await readFile(filePath);

  const errors: ParseError[] = [];
  const json: unknown = parse(fileContents, errors, {
    allowTrailingComma: true,
  });
  if (errors.length > 0) {
    const errorDescriptions = errors.map(
      (error) =>
        `${printParseErrorCode(error.error)} at offset ${error.offset}`,
    );
    throw new Error(
      `Failed to parse a file as JSONC: ${filePath}\n${errorDescriptions.join("\n")}`,
    );
  }

  return json;
}
