/**
 * The recommended config disables these rules in JavaScript files, since they only make sense with
 * TypeScript code.
 */
export const RULES_DISABLED_FOR_JAVASCRIPT = [
  "no-let-any",
  "no-object-any",
  "require-capital-const-assertions",
  "require-capital-read-only",
] as const;
