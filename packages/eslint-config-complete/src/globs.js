const CONFIG_FILE_EXTENSIONS = "{js,cjs,mjs,ts,cts,mts}";

export const JAVASCRIPT_FILES = ["**/*.js", "**/*.cjs", "**/*.mjs", "**/*.jsx"];

export const TYPESCRIPT_FILES = ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"];

/** Matches files like "eslint.config.mjs" and "eslint.config.json.mjs" in the current directory. */
export const ROOT_CONFIG_FILES = [
  `*.config.${CONFIG_FILE_EXTENSIONS}`,
  `*.config.*.${CONFIG_FILE_EXTENSIONS}`,
];

/** Matches files like "eslint.config.mjs" and "eslint.config.json.mjs" in any directory. */
export const CONFIG_FILES = ROOT_CONFIG_FILES.map((glob) => `**/${glob}`);

export const ESLINT_CONFIG_FILES = [
  `**/eslint.config.${CONFIG_FILE_EXTENSIONS}`,
  `**/eslint.config.*.${CONFIG_FILE_EXTENSIONS}`,
];
