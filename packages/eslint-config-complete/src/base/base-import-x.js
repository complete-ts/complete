import esLintPluginImportX from "eslint-plugin-import-x";
import { defineConfig } from "eslint/config";

/**
 * @type {Record<string, import("@typescript-eslint/utils").TSESLint.SharedConfig.RuleEntry>}
 * @see https://github.com/un-ts/eslint-plugin-import-x/blob/master/README.md#helpful-warnings
 */
const HELPFUL_WARNINGS = {
  "import-x/export": "error",

  /**
   * Superseded by the `deprecation/deprecation` rule. (That rule is better because it catches
   * deprecated usage that does not come from import statements specifically.)
   */
  "import-x/no-deprecated": "off",

  "import-x/no-empty-named-blocks": "error",

  /** We add common patterns to the "devDependencies" array. */
  "import-x/no-extraneous-dependencies": [
    "error",
    {
      devDependencies: [
        // From:
        // https://github.com/airbnb/javascript/blob/master/packages/eslint-config-airbnb-base/rules/imports.js
        "spec/**", // mocha, rspec-like pattern
        "**/__tests__/**", // jest pattern
        "**/__mocks__/**", // jest pattern
        "test.{js,jsx}", // repos with a single test file
        "test-*.{js,jsx}", // repos with multiple top-level test files
        "**/*{.,_}{test,spec}.{js,jsx}", // tests where the extension or filename suffix denotes that it is a test
        "**/gulpfile.js", // Gulp config
        "**/gulpfile.*.js", // Gulp config
        "**/Gruntfile{,.js}", // Grunt config
        "**/protractor.conf.js", // protractor config
        "**/protractor.conf.*.js", // protractor config
        "**/karma.conf.js", // karma config

        "**/scripts/**", // Files inside of a "scripts" directory.
        "**/test/**", // Files inside of a "test" directory.
        "**/tests/**", // Files inside of a "tests" directory.
        "**/*.test.{js,cjs,mjs,jsx,ts,cts,mts,tsx}", // Test files
        "**/*.config.{js,cjs,mjs,ts,cts,mts}", // Config files like "eslint.config.mjs"
        "**/*.config.*.{js,cjs,mjs,ts,cts,mts}", // Config files like "eslint.config.json.mjs"
      ],
      optionalDependencies: false,
    },
  ],

  "import-x/no-mutable-exports": "error",
  "import-x/no-named-as-default": "error",

  /**
   * Disabled because this is [already handled by the TypeScript
   * compiler](https://typescript-eslint.io/linting/troubleshooting/performance-troubleshooting/#eslint-plugin-import).
   */
  "import-x/no-named-as-default-member": "off",

  /**
   * Disabled since it has a lot of [false
   * positives](https://github.com/un-ts/eslint-plugin-import-x/pull/157).
   */
  "import-x/no-rename-default": "off",

  /**
   * Disabled since this check is better performed by the [`knip`](https://github.com/webpro/knip)
   * tool.
   */
  "import-x/no-unused-modules": "off",
};

/**
 * @type {Record<string, import("@typescript-eslint/utils").TSESLint.SharedConfig.RuleEntry>}
 * @see https://github.com/un-ts/eslint-plugin-import-x/blob/master/README.md#module-systems
 */
const MODULE_SYSTEMS = {
  "import-x/no-amd": "error",
  "import-x/no-commonjs": "error",
  "import-x/no-import-module-exports": "error",

  /** Disabled because it is only used in specific environments (like the browser). */
  "import-x/no-nodejs-modules": "off",

  /** Disabled because this is already handled by the TypeScript compiler. */
  "import-x/unambiguous": "off",
};

/**
 * @type {Record<string, import("@typescript-eslint/utils").TSESLint.SharedConfig.RuleEntry>}
 * @see https://github.com/un-ts/eslint-plugin-import-x/blob/master/README.md#static-analysis
 */
const STATIC_ANALYSIS = {
  /**
   * Disabled because this is [already handled by the TypeScript
   * compiler](https://typescript-eslint.io/linting/troubleshooting/performance-troubleshooting/#eslint-plugin-import).
   */
  "import-x/default": "off",

  /**
   * Disabled because this is [already handled by the TypeScript
   * compiler](https://typescript-eslint.io/linting/troubleshooting/performance-troubleshooting/#eslint-plugin-import).
   */
  "import-x/named": "off",

  /**
   * Disabled because this is [already handled by the TypeScript
   * compiler](https://typescript-eslint.io/linting/troubleshooting/performance-troubleshooting/#eslint-plugin-import).
   */
  "import-x/namespace": "off",

  "import-x/no-absolute-path": "error",
  "import-x/no-cycle": "error",
  "import-x/no-dynamic-require": "error",

  /** Disabled since a prescribed import pattern is not generalizable enough across projects. */
  "import-x/no-internal-modules": "off",

  "import-x/no-relative-packages": "error",

  /**
   * Disabled since a forward import direction pattern is not generalizable enough across projects.
   */
  "import-x/no-relative-parent-imports": "off",

  /** Disabled since this rule should only contain a project-specific path restriction. */
  "import-x/no-restricted-paths": "off",

  "import-x/no-self-import": "error",

  "import-x/no-self-package-import": "error",

  /**
   * Disabled because this is [already handled by the TypeScript
   * compiler](https://github.com/iamturns/eslint-config-airbnb-typescript/blob/master/lib/shared.js).
   */
  "import-x/no-unresolved": "off",

  "import-x/no-useless-path-segments": "error",
  "import-x/no-webpack-loader-syntax": "error",
};

/**
 * @type {Record<string, import("@typescript-eslint/utils").TSESLint.SharedConfig.RuleEntry>}
 * @see https://github.com/un-ts/eslint-plugin-import-x/blob/master/README.md#style-guide
 */
const STYLE_GUIDE = {
  /**
   * Disabled because packages commonly expose their API with an "index.ts" file that re-exports the
   * other files.
   */
  "import-x/avoid-barrel-files": "off",

  /**
   * Disabled because packages commonly expose their API with an "index.ts" file that re-exports the
   * other files.
   */
  "import-x/avoid-importing-barrel-files": "off",

  /** Disabled because it conflicts with the `import-x/prefer-namespace-import` rule. */
  "import-x/avoid-namespace-import": "off",

  /**
   * Disabled because packages commonly expose their API with an "index.ts" file that re-exports the
   * other files.
   */
  "import-x/avoid-re-export-all": "off",

  "import-x/consistent-type-specifier-style": "error",

  /** Disabled because it is only useful in environments that use webpack. */
  "import-x/dynamic-import-chunkname": "off",

  /** Disabled because this style is not generally used. */
  "import-x/exports-last": "off",

  /** Disabled because this is already handled by the TypeScript compiler. */
  "import-x/extensions": "off",

  "import-x/first": "error",

  /** Disabled because this style is not generally used. */
  "import-x/group-exports": "off",

  /** Disabled since it will trigger false positives in codebases that prefer smaller files. */
  "import-x/max-dependencies": "off",

  "import-x/newline-after-import": "error",

  /**
   * Disabled since we disallow default exports elsewhere in this config (in favor of named
   * exports).
   */
  "import-x/no-anonymous-default-export": "off",

  /**
   * The case against default exports is [laid out by Basarat Ali
   * Syed](https://basarat.gitbook.io/typescript/main-1/defaultisbad).
   */
  "import-x/no-default-export": "error",

  "import-x/no-duplicates": "error",
  "import-x/no-named-default": "error",

  /**
   * Disabled since we disallow default exports elsewhere in this config (in favor of named
   * exports).
   */
  "import-x/no-named-export": "off",

  /**
   * Disabled since it is too prescriptive for a general audience. (Using `import * as` is common.)
   */
  "import-x/no-namespace": "off",

  "import-x/no-unassigned-import": "error",

  /** Disabled because this is automatically handled by `prettier-plugin-organize-imports`. */
  "import-x/order": "off",

  /**
   * Disabled because we disallow default exports elsewhere in this config (in favor of named
   * exports).
   */
  "import-x/prefer-default-export": "off",

  "import-x/prefer-namespace-import": "error",
};

/**
 * Omit `.d.ts` because:
 * 1. TypeScript compilation already confirms that types are resolved.
 * 2. It would mask an unresolved `.ts`/`.tsx`/`.js`/`.jsx` implementation.
 */
const TYPESCRIPT_EXTENSIONS = [".ts", ".cts", ".mts", ".tsx"];

const ALL_EXTENSIONS = [
  ...TYPESCRIPT_EXTENSIONS,
  ".js",
  ".cjs",
  ".mjs",
  ".jsx",
];

/**
 * This ESLint config only contains rules from `eslint-plugin-import-x`:
 * https://github.com/un-ts/eslint-plugin-import-x
 *
 * Rules are separated into categories:
 * 1) Helpful warnings
 * 2) Module systems
 * 3) Static analysis
 * 4) Style guide
 */
export const baseImportX = defineConfig(
  {
    plugins: {
      "import-x": esLintPluginImportX,
    },

    rules: {
      ...HELPFUL_WARNINGS,
      ...MODULE_SYSTEMS,
      ...STATIC_ANALYSIS,
      ...STYLE_GUIDE,
    },

    // Beyond just specifying the plugin, additional configuration is necessary to make the plugin
    // work properly with TypeScript:
    // - First, the "eslint-import-resolver-typescript" package needs to be installed, or else an
    //   error will appear: "Resolve error: typescript with invalid interface loaded as resolver"
    // - However, it is discussed in this issue to include that dep as part of
    //   "eslint-plugin-import-x" itself:
    // https://github.com/un-ts/eslint-plugin-import-x/issues/150
    // - Second, we extend the upstream TypeScript configuration:
    // https://github.com/un-ts/eslint-plugin-import-x/blob/master/src/config/typescript.ts
    settings: {
      "import-x/extensions": ALL_EXTENSIONS,
      "import-x/external-module-folders": [
        "node_modules",
        "node_modules/@types",
      ],
      "import-x/parsers": {
        "@typescript-eslint/parser": TYPESCRIPT_EXTENSIONS,
      },
      "import-x/resolver": {
        typescript: true,
      },
    },
  },

  // Disable some TypeScript-specific rules in JavaScript files.
  {
    files: ["**/*.js", "**/*.cjs", "**/*.mjs", "**/*.jsx"],
    rules: {
      "import-x/no-commonjs": "off",
    },
  },

  // Some configuration files must export a default object as a design limitation.
  {
    files: [
      "**/*.config.{js,mjs,ts,mts}", // Config files like "eslint.config.mjs"
      "**/*.config.*.{js,mjs,ts,mts}", // Config files like "eslint.config.json.mjs"
      "sidebars.js", // Docusaurus config file
      "sidebars.ts", // Docusaurus config file
    ],
    rules: {
      "import-x/no-default-export": "off",
    },
  },

  {
    files: [
      "**/eslint.config.{js,cjs,mjs,ts,cts,mts}", // Config files like "eslint.config.mjs"
      "**/eslint.config.*.{js,cjs,mjs,ts,cts,mts}", // Config files like "eslint.config.json.mjs"
    ],
    rules: {
      // TypeScript projects that use "complete-lint" have a false positive when importing
      // "defineConfig" from "eslint/config", because "eslint" is a transitive dependency in
      // "complete-lint". Similarly, importing "completeConfigBase" from "eslint-config-complete"
      // fails, because "eslint-config-complete" is a transitive dependency in "complete-lint".
      "import-x/no-extraneous-dependencies": [
        "error",
        {
          devDependencies: [
            "**/eslint.config.{js,cjs,mjs,ts,cts,mts}", // Config files like "eslint.config.mjs"
            "**/eslint.config.*.{js,cjs,mjs,ts,cts,mts}", // Config files like "eslint.config.json.mjs"
          ],
          optionalDependencies: false,
          whitelist: ["eslint", "eslint-config-complete"],
        },
      ],

      // ESLint configuration files in monorepos often intentionally import from the "packages"
      // subdirectory, because the config files are JavaScript so they cannot use tsconfig-paths.
      "import-x/no-relative-packages": "off",
    },
  },
);
