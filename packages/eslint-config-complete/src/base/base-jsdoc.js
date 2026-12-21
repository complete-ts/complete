import esLintPluginJSDoc from "eslint-plugin-jsdoc";
import { defineConfig } from "eslint/config";
import { JAVASCRIPT_FILES } from "../globs.js";

/**
 * This ESLint config only contains rules from `eslint-plugin-jsdoc`:
 * https://github.com/gajus/eslint-plugin-jsdoc
 */
export const baseJSDoc = defineConfig(
  {
    plugins: {
      jsdoc: esLintPluginJSDoc,
    },

    rules: {
      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/check-access": "off",

      /** Superseded by the `complete/limit-jsdoc-comments` rule. */
      "jsdoc/check-alignment": "off",

      /**
       * Disabled since it [does not work with ESLint 8 or
       * newer](https://github.com/eslint/eslint/issues/14745).
       */
      "jsdoc/check-examples": "off",

      /** Superseded by the `complete/limit-jsdoc-comments` rule. */
      "jsdoc/check-indentation": "off",

      /**
       * Disabled since this is not a common formatting scheme. It is also not recommended by the
       * plugin authors.
       */
      "jsdoc/check-line-alignment": "off",

      "jsdoc/check-param-names": "error",

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/check-property-names": "off",

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/check-syntax": "off",

      "jsdoc/check-tag-names": [
        "error",
        {
          definedTags: [
            // Ignore tags used by the TypeScript compiler:
            // https://www.typescriptlang.org/tsconfig#stripInternal
            "internal",

            // Ignore tags used in TypeDoc:
            // https://typedoc.org/guides/doccomments/
            "category",
            "hidden",
            "notExported", // From: typedoc-plugin-not-exported
            "rename", // From: typedoc-plugin-rename

            // Ignore tags used in TypeScriptToLua:
            // https://typescripttolua.github.io/docs/advanced/compiler-annotations
            "customName",
            "noResolution",
            "noSelf",
            "noSelfInFile",

            // Ignore tags used in `ts-json-schema-generator`:
            // https://github.com/vega/ts-json-schema-generator
            "minimum",
            "maximum",

            // Ignore tags used in `eslint-plugin-complete`:
            // https://github.com/complete-ts/complete/blob/main/packages/eslint-plugin-complete/docs/rules/require-variadic-function-argument.md
            "allowEmptyVariadic",
          ],
        },
      ],

      "jsdoc/check-template-names": "error",

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/check-types": "off",

      "jsdoc/check-values": "error",

      /**
       * Disabled since it is idiomatic in the TypeScript ecosystem to use a mixture of both JSDoc
       * and non-JSDoc comments.
       */
      "jsdoc/convert-to-jsdoc-comments": "off",

      "jsdoc/empty-tags": "error",
      "jsdoc/escape-inline-tags": "error",
      "jsdoc/implements-on-classes": "error",

      /** Disabled since you cannot configure it with a path to the correct "package.json" file. */
      "jsdoc/imports-as-dependencies": "off",

      "jsdoc/informative-docs": "error",

      /**
       * Disabled since it is [currently
       * bugged](https://github.com/gajus/eslint-plugin-jsdoc/issues/1296).
       */
      "jsdoc/lines-before-block": "off",

      /** Superseded by the `complete/jsdoc-full-sentences` rule. */
      "jsdoc/match-description": "off",

      /** Disabled because it is only needed for projects with specific JSDoc requirements. */
      "jsdoc/match-name": "off",

      /** Superseded by the `complete/limit-jsdoc-comments` rule. */
      "jsdoc/multiline-blocks": "off",

      /**
       * Disabled because it provides little value; it only detects JSDoc comments with tags in
       * them.
       */
      "jsdoc/no-bad-blocks": "off",

      /** Superseded by the `complete/format-jsdoc-comments` rule. */
      "jsdoc/no-blank-block-descriptions": "off",

      /** Superseded by the `complete/no-empty-jsdoc` rule. */
      "jsdoc/no-blank-blocks": "off",

      /** Disabled because it provides little value; the `@default` tag is rare. */
      "jsdoc/no-defaults": "off",

      /** Disabled because it is too project-specific. */
      "jsdoc/no-missing-syntax": "off",

      /** Superseded by the `complete/limit-jsdoc-comments` rule. */
      "jsdoc/no-multi-asterisks": "off",

      /**
       * Disabled because it is intended for disabling of specific language features per-project.
       */
      "jsdoc/no-restricted-syntax": "off",

      /** The `contexts` option is set to `any` to make the rule stricter. */
      "jsdoc/no-types": ["error", { contexts: ["any"] }],

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/no-undefined-types": "off",

      /** Superseded by the `@typescript-eslint/no-unnecessary-type-assertion` rule. */
      "jsdoc/no-unnecessary-type-assertion": "off",

      "jsdoc/normalize-see-links": "error",

      /**
       * Disabled since it is not idiomatic in the ecosystem to do this, especially in configuration
       * files like "prettier.config.mjs".
       */
      "jsdoc/prefer-import-tag": "off",

      "jsdoc/reject-any-type": "error",
      "jsdoc/reject-function-type": "error",
      "jsdoc/require-asterisk-prefix": "error",

      /** Disabled because it is overboard for every function to have a description. */
      "jsdoc/require-description": "off",

      /** Superseded by the `complete/jsdoc-complete-sentences` rule. */
      "jsdoc/require-description-complete-sentence": "off",

      /** Disabled because it is overboard for every function to require an example. */
      "jsdoc/require-example": "off",

      /** Disabled because it is overboard for every file to require an overview. */
      "jsdoc/require-file-overview": "off",

      /**
       * The `never` option is provided to make the rule match the format of the official TypeScript
       * codebase.
       */
      "jsdoc/require-hyphen-before-param-description": ["error", "never"],

      /** Disabled since it is overboard for every function to have a JSDoc comment. */
      "jsdoc/require-jsdoc": "off",

      "jsdoc/require-next-description": "error",
      "jsdoc/require-next-type": "error",

      /** Configured to only apply when there are one or more parameters. */
      "jsdoc/require-param": [
        "error",
        {
          contexts: [
            {
              comment: 'JsdocBlock:has(JsdocTag[tag="param"])',
              context: "FunctionDeclaration",
            },
          ],
        },
      ],

      /** The `contexts` option is set to `any` to make the rule stricter. */
      "jsdoc/require-param-description": ["error", { contexts: ["any"] }],

      /** The `contexts` option is set to `any` to make the rule stricter. */
      "jsdoc/require-param-name": ["error", { contexts: ["any"] }],

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/require-param-type": "off",

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/require-property": "off",

      "jsdoc/require-property-description": "error",
      "jsdoc/require-property-name": "error",

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/require-property-type": "off",

      /** Disabled because it is overboard to document every throw statement. */
      "jsdoc/require-rejects": "off",

      /** Disabled because it is overboard for every function to document every return value. */
      "jsdoc/require-returns": "off",

      /** Disabled because it is overboard for every function to document every return value. */
      "jsdoc/require-returns-check": "off",

      /** The `contexts` option is set to `any` to make the rule stricter. */
      "jsdoc/require-returns-description": ["error", { contexts: ["any"] }],

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/require-returns-type": "off",

      /** Disabled since it is expected to be configured with project-specific keywords. */
      "jsdoc/require-tags": "off",

      /** Disabled because it is overboard to document every generic type variable. */
      "jsdoc/require-template": "off",

      "jsdoc/require-template-description": "error",

      /** Disabled because it is overboard to document every throw statement. */
      "jsdoc/require-throws": "off",

      "jsdoc/require-throws-description": "error",

      /**
       * Disabled since in most cases, the type of a thrown error will simply be `Error`, making the
       * annotation superfluous.
       */
      "jsdoc/require-throws-type": "off",

      /** Disabled because it is overboard to document every yield. */
      "jsdoc/require-yields": "off",

      /** Disabled because it is overboard to document every yield. */
      "jsdoc/require-yields-check": "off",

      "jsdoc/require-yields-description": "error",
      "jsdoc/require-yields-type": "error",
      "jsdoc/sort-tags": "error",

      /** Superseded by the `complete/format-jsdoc-comments` rule. */
      "jsdoc/tag-lines": "off",

      /**
       * Disabled since it is only useful in certain environments (e.g., when your project converts
       * JSDoc comments to Markdown).
       */
      "jsdoc/text-escaping": "off",

      /** Superseded by the `@typescript-eslint/ban-ts-comment` rule. */
      "jsdoc/ts-ban-ts-comment": "off",

      "jsdoc/ts-method-signature-style": "error",
      "jsdoc/ts-no-empty-object-type": "error",
      "jsdoc/ts-no-unnecessary-template-expression": "error",
      "jsdoc/ts-prefer-function-type": "error",
      "jsdoc/type-formatting": "error",

      /** Disabled because it is not needed in TypeScript. */
      "jsdoc/valid-types": "off",
    },
  },

  // Disable some TypeScript-specific rules in JavaScript files.
  {
    files: JAVASCRIPT_FILES,
    rules: {
      "jsdoc/no-types": "off",
      "jsdoc/require-param-description": "off",
      "jsdoc/require-returns-description": "off",
    },
  },
);
