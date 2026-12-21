// @ts-check

import { fileURLToPath } from "node:url";

/** @type {import("jest").Config} */
const config = {
  // See: https://jestjs.io/docs/configuration#modulenamemapper-objectstring-string--arraystring
  // Even though we are not using `ts-jest`, we must apply the same ESM fix as documented here:
  // https://github.com/swc-project/jest/issues/64#issuecomment-1029753225
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
  },

  // See: https://jestjs.io/docs/configuration#testpathignorepatterns-arraystring
  testPathIgnorePatterns: ["/dist/", "/node_modules/"],

  // See:
  // https://jestjs.io/docs/configuration#transform-objectstring-pathtotransformer--pathtotransformer-object
  // Jest resolves the string "babel-jest" to its own copy, which uses Babel 7. Thus, we must pass
  // the path to the copy that uses the same Babel version as the presets in "babel.config.cjs".
  transform: {
    "\\.[jt]sx?$": fileURLToPath(import.meta.resolve("babel-jest")),
  },
};

export default config;
