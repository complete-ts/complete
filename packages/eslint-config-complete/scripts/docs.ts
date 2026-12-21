// This script also checks for missing rules from all of the ESLint plugins.

import esLintJS from "@eslint/js";
import { AST_TOKEN_TYPES, parse } from "@typescript-eslint/typescript-estree";
import type { FlatConfig } from "@typescript-eslint/utils/ts-eslint";
import type { ReadonlyRecord } from "complete-common";
import {
  assertDefined,
  assertString,
  isArray,
  isObject,
  kebabCaseToCamelCase,
  mapAsync,
  trimPrefix,
} from "complete-common";
import { readFile, setMarkdownContentInsideHTMLMarker } from "complete-node";
import type { Linter } from "eslint";
import esLintConfigPrettier from "eslint-config-prettier";
import esLintPluginComplete from "eslint-plugin-complete";
import esLintPluginImportX from "eslint-plugin-import-x";
import esLintPluginJSDoc from "eslint-plugin-jsdoc";
import esLintPluginN from "eslint-plugin-n";
import esLintPluginPerfectionist from "eslint-plugin-perfectionist";
import esLintPluginRegexp from "eslint-plugin-regexp";
import esLintPluginUnicorn from "eslint-plugin-unicorn";
import path from "node:path";
import url from "node:url";
import tseslint from "typescript-eslint";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const PACKAGE_NAME = path.basename(PACKAGE_ROOT);
const BASE_CONFIGS_PATH = path.join(PACKAGE_ROOT, "src", "base");
export const WEBSITE_ROOT_PATH = path.join(PACKAGE_ROOT, "website-root.md");

// -------------------------------------------------------------------------------------------------

/**
 * We only need the rule sets for the 6 main configs.
 *
 * @see
 * https://github.com/typescript-eslint/typescript-eslint/tree/main/packages/eslint-plugin/src/configs
 */
const TYPESCRIPT_ESLINT_RULES_SET = {
  recommended: getTypeScriptESLintConfigRuleSet("recommended"),
  "recommended-type-checked": getTypeScriptESLintConfigRuleSet(
    "recommended-type-checked",
  ),
  strict: getTypeScriptESLintConfigRuleSet("strict"),
  "strict-type-checked": getTypeScriptESLintConfigRuleSet(
    "strict-type-checked",
  ),
  stylistic: getTypeScriptESLintConfigRuleSet("stylistic"),
  "stylistic-type-checked": getTypeScriptESLintConfigRuleSet(
    "stylistic-type-checked",
  ),
} as const;

function getTypeScriptESLintConfigRuleSet(
  configName: string,
): ReadonlySet<string> {
  const configNameCamelCase = kebabCaseToCamelCase(configName);
  const configKey = configNameCamelCase as keyof typeof tseslint.configs;
  const configArray = tseslint.configs[configKey] as
    FlatConfig.Config[] | undefined;
  assertDefined(
    configArray,
    `Failed to parse the "typescript-eslint/${configName}" config.`,
  );

  const ruleSet = new Set<string>();

  for (const config of configArray) {
    const { rules } = config;
    if (rules === undefined) {
      continue;
    }

    for (const [key, value] of Object.entries(rules)) {
      if (value === "warn" || value === "error") {
        ruleSet.add(key);
      }
    }
  }

  return ruleSet;
}

function getRuleNameSet(
  rules: object | undefined,
  configName: string,
): ReadonlySet<string> {
  assertDefined(
    rules,
    `Failed to parse the rules of the config: ${configName}`,
  );
  return new Set(Object.keys(rules));
}

interface ParentConfig {
  readonly name: string;
  readonly link: string;
  readonly rules: ReadonlySet<string>;

  /** The config is not listed for rules that are already in one of these more basic configs. */
  readonly excludedBy?: ReadonlyArray<ReadonlySet<string>>;
}

/** The parent configs, in the order that they are listed in the rules table. */
const PARENT_CONFIGS = [
  {
    name: "eslint/recommended",
    link: "https://github.com/eslint/eslint/blob/main/packages/js/src/configs/eslint-recommended.js",
    rules: getRuleNameSet(
      esLintJS.configs.recommended.rules,
      "eslint/recommended",
    ),
  },
  {
    name: "@typescript-eslint/recommended-type-checked",
    link: "https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/src/configs/recommended-type-checked.ts",
    rules: TYPESCRIPT_ESLINT_RULES_SET["recommended-type-checked"],
    excludedBy: [TYPESCRIPT_ESLINT_RULES_SET.recommended],
  },
  {
    name: "@typescript-eslint/recommended",
    link: "https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/src/configs/recommended.ts",
    rules: TYPESCRIPT_ESLINT_RULES_SET.recommended,
  },
  {
    name: "@typescript-eslint/strict-type-checked",
    link: "https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/src/configs/strict-type-checked.ts",
    rules: TYPESCRIPT_ESLINT_RULES_SET["strict-type-checked"],
    excludedBy: [
      TYPESCRIPT_ESLINT_RULES_SET.strict,
      TYPESCRIPT_ESLINT_RULES_SET["recommended-type-checked"],
    ],
  },
  {
    name: "@typescript-eslint/strict",
    link: "https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/src/configs/strict.ts",
    rules: TYPESCRIPT_ESLINT_RULES_SET.strict,
    excludedBy: [TYPESCRIPT_ESLINT_RULES_SET.recommended],
  },
  {
    name: "@typescript-eslint/stylistic-type-checked",
    link: "https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/src/configs/stylistic-type-checked.ts",
    rules: TYPESCRIPT_ESLINT_RULES_SET["stylistic-type-checked"],
    excludedBy: [TYPESCRIPT_ESLINT_RULES_SET.stylistic],
  },
  {
    name: "@typescript-eslint/stylistic",
    link: "https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/src/configs/stylistic.ts",
    rules: TYPESCRIPT_ESLINT_RULES_SET.stylistic,
  },
  {
    name: "import-x/recommended",
    link: "https://github.com/un-ts/eslint-plugin-import-x/blob/master/src/config/recommended.ts",
    rules: getRuleNameSet(
      esLintPluginImportX.configs.recommended.rules,
      "import-x/recommended",
    ),
  },
  {
    name: "jsdoc/recommended",
    link: "https://github.com/gajus/eslint-plugin-jsdoc/blob/main/src/index.js",
    rules: getRuleNameSet(
      esLintPluginJSDoc.configs["flat/recommended"].rules,
      "jsdoc/recommended",
    ),
  },
  {
    name: "n/recommended",
    link: "https://github.com/eslint-community/eslint-plugin-n/blob/master/lib/configs/_commons.js",
    rules: getRuleNameSet(
      esLintPluginN.configs.recommended.rules,
      "n/recommended",
    ),
  },
  {
    name: "perfectionist/recommended-alphabetical",
    link: "https://github.com/azat-io/eslint-plugin-perfectionist/blob/main/index.ts",
    rules: getRuleNameSet(
      esLintPluginPerfectionist.configs["recommended-alphabetical"].rules,
      "perfectionist/recommended-alphabetical",
    ),
  },
  {
    name: "regexp/recommended",
    link: "https://github.com/ota-meshi/eslint-plugin-regexp/blob/master/lib/configs/recommended.ts",
    rules: getRuleNameSet(
      esLintPluginRegexp.configs.recommended.rules,
      "regexp/recommended",
    ),
  },
  {
    name: "unicorn/recommended",
    link: "https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/configs/recommended.js",
    rules: getRuleNameSet(
      esLintPluginUnicorn.configs.recommended.rules,
      "unicorn/recommended",
    ),
  },
  {
    name: "complete/recommended",
    link: "https://github.com/complete-ts/complete/blob/main/packages/eslint-plugin-complete/src/configs/recommended.ts",
    rules: getRuleNameSet(
      esLintPluginComplete.configs.recommended[0]?.rules,
      "complete/recommended",
    ),
  },
  {
    name: "eslint-config-prettier",
    link: "https://github.com/prettier/eslint-config-prettier/blob/main/index.js",
    rules: getRuleNameSet(esLintConfigPrettier.rules, "eslint-config-prettier"),
  },
] as const satisfies readonly ParentConfig[];

// -------------------------------------------------------------------------------------------------

interface RuleSection {
  readonly configName: string;
  readonly headerTitle: string;
  readonly pluginURL: string;
  readonly ruleURL: string;

  /**
   * Gets every rule of the upstream plugin, so that the base config can be checked for missing or
   * deprecated rules. Undefined for base configs that only turn on a few rules on purpose.
   */
  readonly getUpstreamRules: (() => readonly string[]) | undefined;

  /**
   * The rules to list for a plugin that has no base config because its own recommended config is
   * used instead.
   */
  readonly listedRuleNames?: readonly string[];
}

interface BaseConfig {
  readonly fileName: string;
  readonly rules: ReadonlyRecord<string, Readonly<Linter.RuleEntry>>;
  readonly ruleComments: ReadonlyMap<string, string>;
}

interface RowDetails {
  readonly enabled: boolean;
  readonly comments: string;
  readonly sourceFileLink: string;
}

const RULE_SECTIONS = [
  {
    configName: "eslint",
    headerTitle: "Core ESLint Rules",
    pluginURL: "https://eslint.org/docs/latest/rules/",
    ruleURL: "https://eslint.org/docs/latest/rules/__RULE_NAME__",
    getUpstreamRules: () => getAllRulesFromCoreESLint(esLintJS),
  },
  {
    configName: "typescript-eslint",
    headerTitle: "`@typescript-eslint` Rules",
    pluginURL: "https://typescript-eslint.io/rules/",
    ruleURL: "https://typescript-eslint.io/rules/__RULE_NAME__/",
    getUpstreamRules: () => getAllRulesFromTSESLint(tseslint),
  },
  {
    configName: "import-x",
    headerTitle: getPluginHeaderTitle("import-x"),
    pluginURL: "https://github.com/un-ts/eslint-plugin-import-x",
    ruleURL:
      "https://github.com/un-ts/eslint-plugin-import-x/blob/master/docs/rules/__RULE_NAME__.md",
    getUpstreamRules: () =>
      getAllRulesFromPlugin("import-x", esLintPluginImportX),
  },
  {
    configName: "jsdoc",
    headerTitle: getPluginHeaderTitle("jsdoc"),
    pluginURL: "https://github.com/gajus/eslint-plugin-jsdoc",
    ruleURL:
      "https://github.com/gajus/eslint-plugin-jsdoc/blob/main/docs/rules/__RULE_NAME__.md",
    getUpstreamRules: () => getAllRulesFromPlugin("jsdoc", esLintPluginJSDoc),
  },
  {
    configName: "n",
    headerTitle: getPluginHeaderTitle("n"),
    pluginURL: "https://github.com/eslint-community/eslint-plugin-n",
    ruleURL:
      "https://github.com/eslint-community/eslint-plugin-n/blob/master/docs/rules/__RULE_NAME__.md",
    getUpstreamRules: () => getAllRulesFromPlugin("n", esLintPluginN),
  },
  {
    configName: "perfectionist",
    headerTitle: getPluginHeaderTitle("perfectionist"),
    pluginURL: "https://perfectionist.dev/rules",
    ruleURL: "https://perfectionist.dev/rules/__RULE_NAME__",
    getUpstreamRules: () =>
      getAllRulesFromPlugin("perfectionist", esLintPluginPerfectionist),
  },
  {
    configName: "regexp",
    headerTitle: getPluginHeaderTitle("regexp"),
    pluginURL: "https://github.com/ota-meshi/eslint-plugin-regexp",
    ruleURL:
      "https://github.com/ota-meshi/eslint-plugin-regexp/blob/master/docs/rules/__RULE_NAME__.md",
    getUpstreamRules: () => getAllRulesFromPlugin("regexp", esLintPluginRegexp),
  },
  {
    configName: "stylistic",
    headerTitle: "`@stylistic` Rules",
    pluginURL: "https://eslint.style/",
    ruleURL: "https://eslint.style/rules/__RULE_NAME__",
    getUpstreamRules: undefined,
  },
  {
    configName: "unicorn",
    headerTitle: getPluginHeaderTitle("unicorn"),
    pluginURL: "https://github.com/sindresorhus/eslint-plugin-unicorn",
    ruleURL:
      "https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/__RULE_NAME__.md",
    getUpstreamRules: () =>
      getAllRulesFromPlugin("unicorn", esLintPluginUnicorn),
  },
  {
    configName: "complete",
    headerTitle: getPluginHeaderTitle("complete"),
    pluginURL: "https://complete-ts.github.io/eslint-plugin-complete",
    ruleURL:
      "https://complete-ts.github.io/eslint-plugin-complete/rules/__RULE_NAME__",
    getUpstreamRules: undefined,
    listedRuleNames: Object.keys(esLintPluginComplete.rules),
  },
] as const satisfies readonly RuleSection[];

if (import.meta.main) {
  await setReadmeRules(false);
}

export async function setReadmeRules(quiet: boolean): Promise<void> {
  const sections = await mapAsync(
    RULE_SECTIONS,
    async (ruleSection) => await getMarkdownRuleSection(ruleSection),
  );
  const rulesTable = sections.map((section) => section.markdown).join("");

  await setMarkdownContentInsideHTMLMarker(
    WEBSITE_ROOT_PATH,
    rulesTable,
    "RULES_TABLE",
    PACKAGE_ROOT,
  );

  const problems = sections.flatMap((section) => section.problems);
  if (problems.length > 0) {
    throw new Error(
      `One or more rules were missing or invalid:\n${problems.join("\n")}`,
    );
  }

  if (!quiet) {
    console.log(`Successfully filled: ${WEBSITE_ROOT_PATH}`);
  }
}

function getPluginHeaderTitle(pluginName: string): string {
  return `\`eslint-plugin-${pluginName}\` Rules`;
}

async function getMarkdownRuleSection(ruleSection: RuleSection): Promise<{
  readonly markdown: string;
  readonly problems: readonly string[];
}> {
  const { configName, headerTitle, pluginURL, ruleURL, getUpstreamRules } =
    ruleSection;
  const header = getMarkdownHeader(headerTitle, pluginURL);

  if (ruleSection.listedRuleNames !== undefined) {
    const rows = ruleSection.listedRuleNames.toSorted().map((ruleName) =>
      getMarkdownTableRow(ruleName, ruleURL, {
        enabled: true,
        comments: "",
        sourceFileLink: "",
      }),
    );

    return {
      markdown: header + rows.join(""),
      problems: [],
    };
  }

  const baseConfig = await getBaseConfig(configName);
  const problems =
    getUpstreamRules === undefined
      ? []
      : auditBaseConfigRules(getUpstreamRules(), baseConfig.rules);

  const ruleNames = Object.keys(baseConfig.rules).toSorted();
  const rows = ruleNames.map((ruleName) =>
    getMarkdownTableRow(ruleName, ruleURL, getRowDetails(ruleName, baseConfig)),
  );

  return {
    markdown: header + rows.join(""),
    problems,
  };
}

async function getBaseConfig(configName: string): Promise<BaseConfig> {
  const fileName = `base-${configName}.js`;
  const baseConfigPath = path.join(BASE_CONFIGS_PATH, fileName);
  const baseConfigURL = url.pathToFileURL(baseConfigPath).toString();
  const baseConfig: unknown = await import(baseConfigURL);

  if (!isObject(baseConfig)) {
    throw new Error(`Failed to parse the base config: ${baseConfigPath}`);
  }

  const values = Object.values(baseConfig);
  if (values.length !== 1) {
    throw new Error(
      `The "${baseConfigURL}" file has more than one export: ${values.length}`,
    );
  }

  const firstExport = values[0];
  if (!isArray(firstExport)) {
    throw new Error(
      `The first export was not an array from: ${baseConfigPath}`,
    );
  }

  const firstConfig = firstExport[0];
  if (!isObject(firstConfig)) {
    throw new Error(
      `The first config was not an object from: ${baseConfigPath}`,
    );
  }

  const { rules } = firstConfig;
  if (!isObject(rules)) {
    throw new Error(`The rules was not an object from: ${baseConfigPath}`);
  }

  const baseConfigText = await readFile(baseConfigPath);

  return {
    fileName,
    rules: rules as ReadonlyRecord<string, Readonly<Linter.RuleEntry>>,
    ruleComments: getRuleCommentsMap(baseConfigText),
  };
}

/**
 * Audit the base config to ensure that we have an entry for each rule corresponding to the upstream
 * code.
 */
function auditBaseConfigRules(
  allRules: readonly string[],
  baseRules: ReadonlyRecord<string, Readonly<Linter.RuleEntry>>,
): readonly string[] {
  const problems: string[] = [];

  // Go through every upstream rule.
  for (const ruleName of allRules) {
    const rule = baseRules[ruleName];
    if (rule !== undefined) {
      continue;
    }

    problems.push(`Failed to find a rule in the base config: ${ruleName}`);
  }

  // Also do the inverted check, which confirms that no deprecated rules are turned on.
  for (const ruleName of Object.keys(baseRules)) {
    if (allRules.includes(ruleName)) {
      continue;
    }

    problems.push(
      `Failed to find a rule in the upstream configuration (probably due to deprecation): ${ruleName}`,
    );
  }

  return problems;
}

function getAllRulesFromCoreESLint(
  esLintJSImport: typeof esLintJS,
): readonly string[] {
  // The "all" config does not contain deprecated rules.
  // https://discord.com/channels/688543509199716507/1286660477912612906
  return Object.keys(esLintJSImport.configs.all.rules);
}

function getAllRulesFromTSESLint(
  tseslintImport: typeof tseslint,
): readonly string[] {
  const { plugin } = tseslintImport;
  const rules = "rules" in plugin ? plugin.rules : undefined;
  if (!isObject(rules)) {
    throw new Error('Failed to parse the rules for: "typescript-eslint"');
  }

  // The plugin name is equal to "typescript-eslint", but the proper prefix includes an "@".
  return Object.keys(rules).map((rule) => `@typescript-eslint/${rule}`);
}

function getAllRulesFromPlugin(
  pluginName: string,
  plugin: { readonly rules?: unknown },
): readonly string[] {
  const { rules } = plugin;
  if (!isObject(rules)) {
    throw new Error(`Failed to parse the rules for: ${pluginName}`);
  }

  return Object.entries(rules)
    .filter(([, rule]) => !isDeprecatedRule(rule))
    .map(([rule]) => `${pluginName}/${rule}`);
}

function isDeprecatedRule(rule: unknown): boolean {
  if (!isObject(rule)) {
    throw new Error("Failed to parse a rule as an object.");
  }

  const { meta } = rule;
  if (meta === undefined) {
    return false;
  }

  if (!isObject(meta)) {
    throw new Error("Failed to parse the rule metadata as an object.");
  }

  const { deprecated } = meta;
  // Newer ESLint rules can use an object here to include deprecation details.
  return deprecated !== undefined && deprecated !== false;
}

function getMarkdownHeader(headerTitle: string, headerLink: string): string {
  return `
### [${headerTitle}](${headerLink})

| Rule Name | Enabled | Parent Configs | Notes | Source File
| --------- | ------- | -------------- | ----- | -----------
`;
}

function getRuleEnabled(
  ruleName: string,
  rule: Readonly<Linter.RuleEntry>,
): boolean {
  const severity = getRuleSeverity(ruleName, rule);

  if (severity !== "error" && severity !== "warn" && severity !== "off") {
    throw new Error(
      `Unknown value of "${severity}" when parsing rule: ${ruleName}`,
    );
  }

  return severity !== "off";
}

function getRuleSeverity(
  ruleName: string,
  rule: Readonly<Linter.RuleEntry>,
): string {
  if (typeof rule === "string") {
    return rule;
  }

  if (isArray(rule)) {
    const firstElement = rule[0];
    assertString(
      firstElement,
      `Failed to parse the first element of a rule as a string: ${ruleName}`,
    );

    return firstElement;
  }

  throw new Error(
    `Failed to parse the type of rule "${ruleName}": ${typeof rule}`,
  );
}

function getParentConfigsLinks(ruleName: string): string {
  const parentConfigs = PARENT_CONFIGS.filter(
    (parentConfig: ParentConfig) =>
      parentConfig.rules.has(ruleName)
      && parentConfig.excludedBy?.some((ruleSet) => ruleSet.has(ruleName))
        !== true,
  );

  if (parentConfigs.length === 0) {
    return "";
  }

  const parentConfigLinks = parentConfigs.map(
    ({ name, link }) => `[\`${name}\`](${link})`,
  );

  return `<ul><li>${parentConfigLinks.join("</li><li>")}</li></ul>`;
}

function getRuleComments(
  ruleName: string,
  rule: Readonly<Linter.RuleEntry>,
  ruleComments: ReadonlyMap<string, string>,
): string {
  if (rule === "off" && isRuleHandledByTypeScriptCompiler(ruleName)) {
    return "Disabled because this is [handled by the TypeScript compiler](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/src/configs/eslint-recommended.ts).";
  }

  if (rule === "off" && isRuleHandledByPrettier(ruleName)) {
    return "Disabled because this is [handled by Prettier](https://github.com/prettier/eslint-config-prettier/blob/main/index.js).";
  }

  return ruleComments.get(ruleName) ?? "";
}

/** Maps each rule name to the block comment directly above it in the base config. */
function getRuleCommentsMap(baseJSText: string): ReadonlyMap<string, string> {
  const { comments } = parse(baseJSText, {
    comment: true, // Needed to extract comments.
    range: true, // Needed to find where the comment ends.
  });

  const ruleComments = new Map<string, string>();

  for (const comment of comments) {
    if (comment.type !== AST_TOKEN_TYPES.Block) {
      continue;
    }

    const endOfCommentPos = comment.range[1];
    const codeLine = getLineOfCodeStartingAtPos(endOfCommentPos, baseJSText);
    const lineWithNoQuotes = codeLine.replaceAll('"', "");
    const colonIndex = lineWithNoQuotes.indexOf(":");
    const lineRuleName = lineWithNoQuotes.slice(0, Math.max(0, colonIndex));

    if (ruleComments.has(lineRuleName)) {
      continue;
    }

    const commentLines = comment.value.split("\n");
    const commentTrimmedLines = commentLines.map((line) =>
      trimPrefix(line.trim(), "*").trim(),
    );
    ruleComments.set(lineRuleName, commentTrimmedLines.join(" "));
  }

  return ruleComments;
}

function isRuleHandledByTypeScriptCompiler(ruleName: string): boolean {
  const ruleNameIndex =
    ruleName as keyof typeof tseslint.configs.eslintRecommended;
  const rule = tseslint.configs.eslintRecommended[ruleNameIndex];
  if (rule === undefined) {
    return false;
  }

  assertString(
    rule,
    `Failed to parse a rule as a string in "@typescript-eslint/eslint-recommended": ${ruleName}`,
  );

  return rule === "off";
}

function isRuleHandledByPrettier(ruleName: string): boolean {
  const rule = esLintConfigPrettier.rules[ruleName];

  // In the config, some rules are disabled with 0 and some are disabled with "off".
  return rule === 0 || rule === "off";
}

function getLineOfCodeStartingAtPos(pos: number, code: string): string {
  // Get rid of the whitespace and newlines between the comment and the code.
  const codeStartingAtPos = code.slice(pos).trim();
  const newlineIndex = codeStartingAtPos.indexOf("\n");

  return newlineIndex === -1
    ? codeStartingAtPos
    : codeStartingAtPos.slice(0, Math.max(0, newlineIndex));
}

function getRowDetails(ruleName: string, baseConfig: BaseConfig): RowDetails {
  const rule = baseConfig.rules[ruleName];
  assertDefined(rule, `Failed to find base rule: ${ruleName}`);

  return {
    enabled: getRuleEnabled(ruleName, rule),
    comments: getRuleComments(ruleName, rule, baseConfig.ruleComments),
    sourceFileLink: `[\`${baseConfig.fileName}\`](https://github.com/complete-ts/complete/blob/main/packages/${PACKAGE_NAME}/src/base/${baseConfig.fileName})`,
  };
}

function getMarkdownTableRow(
  ruleName: string,
  ruleURL: string,
  rowDetails: RowDetails,
): string {
  const baseRuleName = trimCharactersUntilLastCharacter(ruleName, "/");
  const filledRuleURL = ruleURL.replace("__RULE_NAME__", baseRuleName);
  const ruleNameWithLink = `[\`${ruleName}\`](${filledRuleURL})`;
  // eslint-disable-next-line complete/require-ascii
  const enabledEmoji = rowDetails.enabled ? "✅" : "❌";
  const parentConfigsLinks = getParentConfigsLinks(ruleName);

  return `| ${ruleNameWithLink} | ${enabledEmoji} | ${parentConfigsLinks} | ${rowDetails.comments} | ${rowDetails.sourceFileLink}\n`;
}

function trimCharactersUntilLastCharacter(
  string: string,
  character: string,
): string {
  const index = string.lastIndexOf(character);
  return index === -1 ? string : string.slice(index + 1);
}
