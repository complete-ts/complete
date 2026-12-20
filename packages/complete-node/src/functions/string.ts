/**
 * Helper functions for string-based operations from files.
 *
 * @module
 */

import { format, resolveConfig } from "prettier";

export { setContentInsideHTMLMarker } from "complete-common";

/**
 * Helper function to format a text string with Prettier.
 *
 * This is useful to ensure that a file is correctly formatted after modifying it but before writing
 * it back to disk.
 */
export async function formatWithPrettier(
  text: string,
  language: string,
  repoRoot: string,
): Promise<string> {
  const prettierConfig = await resolveConfig(repoRoot);

  return await format(text, {
    parser: language,
    ...prettierConfig,
  });
}
