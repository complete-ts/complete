// @ts-check

/** @type {import("knip").KnipConfig} */
const config = {
  eslint: {},

  ignoreDependencies: [
    "@cspell/cspell-bundled-dicts", // Provided by "cspell" and imported in: cspell.config.jsonc
    "cspell", // Executed in: scripts/lint.ts
    "cspell-check-unused-words", // Executed in: scripts/lint.ts
    "eslint-plugin-complete", // Imported by "eslint-config-complete" in: eslint.config.mjs
    "markdownlint-cli2", // Executed in: scripts/lint.ts
    "npm-check-updates", // Needed by the "update" script.
  ],

  prettier: {},

  workspaces: {
    "packages/complete-cli": {
      ignore: ["file-templates/**"],
    },
    "packages/complete-common": {
      ignoreDependencies: ["unbuild"], // Used by "buildWithUnbuild" in: scripts/build.ts
    },
    "packages/complete-lint": {
      // Since this is a meta-package, Knip will think all of the dependencies are unused.
      ignoreDependencies: [".+"],
    },
    "packages/complete-node": {
      ignoreDependencies: ["unbuild"], // Used by "buildWithUnbuild" in: scripts/build.ts
    },
    "packages/docs": {
      entry: ["homepage.mdx"],
      ignoreDependencies: [
        "@astrojs/check", // Loaded by the "astro check" command in: scripts/lint.mts
      ],
    },
    "packages/eslint-plugin-complete": {
      ignore: [
        "eslint-doc-generator.config.mjs",
        "src/template.ts",
        "tests/template.ts",
        "tests/fixtures/file.ts",
      ],
      ignoreDependencies: [
        "prettier", // Used in: eslint-doc-generator.config.mjs
      ],
    },
    "packages/markdownlint-rule-complete": {
      ignoreDependencies: ["unbuild"], // Used by "buildWithUnbuild" in: scripts/build.ts
    },
  },
};

export default config;
