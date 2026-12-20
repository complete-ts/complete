import esLintPluginStylistic from "@stylistic/eslint-plugin";
import { defineConfig } from "eslint/config";

/**
 * This ESLint config only contains rules from `@stylistic/eslint-plugin`:
 * https://eslint.style/
 */
export const baseStylistic = defineConfig({
  plugins: {
    "@stylistic": esLintPluginStylistic,
  },

  rules: {
    /**
     * Require a blank line before a block comment, unless it is the first thing in its scope.
     * (Prettier keeps existing blank lines, but it does not add new ones.)
     */
    "@stylistic/lines-around-comment": [
      "error",
      {
        allowArrayStart: true,
        allowBlockStart: true,
        allowClassStart: true,
        allowEnumStart: true,
        allowInterfaceStart: true,
        allowModuleStart: true,
        allowObjectStart: true,
        allowTypeStart: true,
        beforeBlockComment: true,
      },
    ],

    /** This rule is not handled by Prettier, so we must use ESLint to enforce it. */
    "@stylistic/lines-between-class-members": [
      "error",
      "always",
      { exceptAfterSingleLine: true },
    ],

    /** Enforce a blank line between functions. (Prettier does not do this by default.) */
    "@stylistic/padding-line-between-statements": [
      "error",
      {
        blankLine: "always",
        next: "function",
        prev: "function",
      },
    ],

    /**
     * We forbid unnecessary backticks by using the options specified in [the
     * `eslint-config-prettier`
     * documentation](https://github.com/prettier/eslint-config-prettier#enforce-backticks).
     */
    "@stylistic/quotes": [
      "error",
      "double",
      {
        allowTemplateLiterals: "never",
        avoidEscape: true,
      },
    ],

    /**
     * Partially superseded by `complete/format-jsdoc-comments` and `complete/format-line-comments`,
     * but those rules do not handle trailing line comments.
     *
     * The `markers` option is provided to make this rule ignore lines that start with "///".
     */
    "@stylistic/spaced-comment": ["error", "always", { markers: ["/"] }],
  },
});
