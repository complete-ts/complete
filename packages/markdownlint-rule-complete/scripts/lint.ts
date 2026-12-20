import { assertArrayString, assertObject } from "complete-common";
import { getFileNamesInDirectory, getJSONC, lintCommands } from "complete-node";
import path from "node:path";
import rules from "../src/index.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(PACKAGE_ROOT, "..", "..");
const RULES_DIRECTORY_PATH = path.join(PACKAGE_ROOT, "src", "rules");
const MARKDOWNLINT_CONFIG_PATH = path.join(
  REPO_ROOT,
  "packages",
  "markdownlint-config-complete",
  "markdownlint.json",
);
const MARKDOWNLINT_CLI2_CONFIG_PATH = path.join(
  REPO_ROOT,
  ".markdownlint-cli2.jsonc",
);

await lintCommands(import.meta.dirname, [
  "tsc --noEmit",
  "tsc --noEmit --project ./scripts/tsconfig.json",
  "tsc --noEmit --project ./tests/tsconfig.json",
  "eslint",
  // eslint-disable-next-line unicorn/prefer-top-level-await
  ["checkRuleRegistrations", checkRuleRegistrations()],
]);

/**
 * Every rule must be present in the rules directory, the "src/index.ts" file, the
 * "markdownlint-config-complete" config, and the "customRules" of the monorepo markdownlint config.
 */
async function checkRuleRegistrations() {
  const ruleFileNames = await getFileNamesInDirectory(
    RULES_DIRECTORY_PATH,
    "files",
  );
  const ruleFileRuleNames = ruleFileNames.map((fileName) =>
    path.basename(fileName, ".ts"),
  );

  const indexRuleNames = rules.map((rule) => rule.names[0] ?? "");

  const markdownlintConfig = await getJSONC(MARKDOWNLINT_CONFIG_PATH);
  assertObject(
    markdownlintConfig,
    `Failed to parse the config: ${MARKDOWNLINT_CONFIG_PATH}`,
  );
  const configRuleNames = Object.keys(markdownlintConfig).filter(
    (key) => !/^MD\d+$/v.test(key),
  );

  const cli2Config = await getJSONC(MARKDOWNLINT_CLI2_CONFIG_PATH);
  assertObject(
    cli2Config,
    `Failed to parse the config: ${MARKDOWNLINT_CLI2_CONFIG_PATH}`,
  );
  const { customRules } = cli2Config;
  assertArrayString(
    customRules,
    `Failed to parse the "customRules" field in: ${MARKDOWNLINT_CLI2_CONFIG_PATH}`,
  );
  const customRuleNames = customRules.map((customRule) =>
    path.basename(customRule, ".ts"),
  );

  const sources = {
    [RULES_DIRECTORY_PATH]: ruleFileRuleNames,
    [path.join(PACKAGE_ROOT, "src", "index.ts")]: indexRuleNames,
    [MARKDOWNLINT_CONFIG_PATH]: configRuleNames,
    [`${MARKDOWNLINT_CLI2_CONFIG_PATH} (customRules)`]: customRuleNames,
  };

  const allRuleNames = new Set(Object.values(sources).flat());
  const problems: string[] = [];
  for (const [source, ruleNames] of Object.entries(sources)) {
    const ruleNamesSet = new Set(ruleNames);
    for (const ruleName of allRuleNames) {
      if (!ruleNamesSet.has(ruleName)) {
        problems.push(`The "${ruleName}" rule is missing from: ${source}`);
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `The markdownlint rule registrations do not match:\n${problems.join("\n")}`,
    );
  }
}
