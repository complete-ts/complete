/**
 * Identity functions that help with narrowing.
 *
 * This module must not import anything so that every other module can use it without causing
 * circular imports.
 *
 * @module
 */

/** A wrapper around `Array.isArray` that narrows to `unknown[]` instead of `any[]`. */
export function isArray(variable: unknown): variable is unknown[] {
  return Array.isArray(variable); // eslint-disable-line complete/prefer-is-array
}

/** Helper function to check every value of an array to see if it is a boolean. */
export function isArrayBoolean(variable: unknown): variable is boolean[] {
  return (
    isArray(variable)
    && variable.every((element) => typeof element === "boolean")
  );
}

/** Helper function to check every value of an array to see if it is a number. */
export function isArrayNumber(variable: unknown): variable is number[] {
  return (
    isArray(variable)
    && variable.every((element) => typeof element === "number")
  );
}

/** Helper function to check every value of an array to see if it is an object. */
export function isArrayObject(
  variable: unknown,
): variable is Array<Record<string, unknown>> {
  return isArray(variable) && variable.every((element) => isObject(element));
}

/** Helper function to check every value of an array to see if it is a string. */
export function isArrayString(variable: unknown): variable is string[] {
  return (
    isArray(variable)
    && variable.every((element) => typeof element === "string")
  );
}

/**
 * Helper function to narrow an unknown value to an object (i.e., a TypeScript record).
 *
 * Under the hood, this checks for `typeof variable === "object"`, `variable !== null`, and
 * `!Array.isArray(variable)`.
 */
export function isObject(
  variable: unknown,
): variable is Record<string, unknown> {
  return (
    typeof variable === "object"
    && variable !== null
    // The improved return type is not needed in this context.
    // eslint-disable-next-line complete/prefer-is-array
    && !Array.isArray(variable)
  );
}
