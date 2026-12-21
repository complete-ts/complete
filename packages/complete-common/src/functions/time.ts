/**
 * Helper functions having to do with time.
 *
 * @module
 */

import { SECOND_IN_MILLISECONDS } from "../constants.js";

/**
 * Helper function to get the number of elapsed seconds since a starting time.
 *
 * By default, this function will return a whole number (using `Math.floor` on the result), but this
 * can be disabled with the "roundToInteger" parameter.
 *
 * For example:
 *
 * ```ts
 * const startTime = Date.now();
 * doSomething();
 * const elapsedSeconds = getElapsedSeconds(startTime);
 * ```
 */
export function getElapsedSeconds(
  startTime: number,
  roundToInteger = true,
): number {
  const endTime = Date.now();
  const elapsedMilliseconds = endTime - startTime;
  const elapsedSeconds = elapsedMilliseconds / SECOND_IN_MILLISECONDS;

  return roundToInteger ? Math.floor(elapsedSeconds) : elapsedSeconds;
}

/**
 * Helper function to sleep for a certain number of seconds.
 *
 * Under the hood, this uses promises with `setTimeout`.
 */
export async function sleep(seconds: number): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, seconds * SECOND_IN_MILLISECONDS);
  });
}
