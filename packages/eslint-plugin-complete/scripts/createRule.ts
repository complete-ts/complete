import { assertStringNotEmpty, isKebabCase, trimSuffix } from "complete-common";
import { readFile, writeFile } from "complete-node";
import path from "node:path";
import { PACKAGE_ROOT, PLUGIN_NAME } from "./constants.js";
import { generateAll } from "./generate.js";
import { getCamelCaseRuleName } from "./utils.js";

const DOCS_PATH = path.join(PACKAGE_ROOT, "docs");
const TEMPLATE_MD_PATH = path.join(DOCS_PATH, "template.md");

const SRC_PATH = path.join(PACKAGE_ROOT, "src");
const TESTS_PATH = path.join(PACKAGE_ROOT, "tests");

const TEMPLATES_PATH = path.join(PACKAGE_ROOT, "scripts", "templates");
const TEMPLATE_SRC_PATH = path.join(TEMPLATES_PATH, "rule.ts");
const TEMPLATE_TEST_PATH = path.join(TEMPLATES_PATH, "ruleTest.ts");

await createRule();

async function createRule() {
  const args = process.argv.slice(2);

  const firstArg = args[0];
  assertStringNotEmpty(
    firstArg,
    'You must provide the rule name as the first argument. e.g., "strict-enums"',
  );

  const secondArg = args[1];
  assertStringNotEmpty(
    secondArg,
    'You must provide the rule description as the second argument. e.g., "Disallows the usage of unsafe enum patterns"',
  );

  const ruleName = firstArg;
  if (!isKebabCase(ruleName)) {
    throw new Error("The rule name must be in kebab-case.");
  }

  const descriptionRaw = secondArg;
  const description = trimSuffix(descriptionRaw, ".");
  if (description.endsWith(".")) {
    throw new Error("The rule description cannot end with a period.");
  }

  await createDocFile(ruleName, description);
  await createSourceFile(ruleName, description);
  await createTestFile(ruleName, description);
  await generateAll();

  console.log(`Successfully created rule: ${ruleName}`);
}

async function createDocFile(ruleName: string, description: string) {
  const templateMDContent = await readFile(TEMPLATE_MD_PATH);
  const content = replaceTemplateText(templateMDContent, ruleName, description);
  const ruleMDPath = path.join(DOCS_PATH, "rules", `${ruleName}.md`);
  await writeFile(ruleMDPath, content);
  console.log(`Created: ${ruleMDPath}`);
}

async function createSourceFile(ruleName: string, description: string) {
  const templateSourceContent = await readFile(TEMPLATE_SRC_PATH);
  const content = replaceTemplateText(
    templateSourceContent,
    ruleName,
    description,
  );
  const contentWithoutComments = removeFirstAndLastLine(content);
  const ruleSourcePath = path.join(SRC_PATH, "rules", `${ruleName}.ts`);
  await writeFile(ruleSourcePath, contentWithoutComments);
  console.log(`Created: ${ruleSourcePath}`);
}

async function createTestFile(ruleName: string, description: string) {
  const templateTestContent = await readFile(TEMPLATE_TEST_PATH);
  const content = replaceTemplateText(
    templateTestContent,
    ruleName,
    description,
  );
  const contentWithoutComments = removeFirstAndLastLine(content);
  const ruleTestPath = path.join(TESTS_PATH, "rules", `${ruleName}.test.ts`);
  await writeFile(ruleTestPath, contentWithoutComments);
  console.log(`Created: ${ruleTestPath}`);
}

function replaceTemplateText(
  text: string,
  ruleName: string,
  ruleDescription: string,
) {
  const ruleNameCamelCase = getCamelCaseRuleName(ruleName);

  return text
    .replaceAll("RULE_NAME_CAMEL_CASE", ruleNameCamelCase)
    .replaceAll("RULE_NAME", ruleName)
    .replaceAll("RULE_DESCRIPTION", ruleDescription)
    .replaceAll("PLUGIN_NAME", PLUGIN_NAME);
}

/** Intended to be used on file content that needs to have a trailing newline. */
function removeFirstAndLastLine(text: string): string {
  const lines = text.trim().split("\n");
  // eslint-disable-next-line unicorn/no-array-front-mutation
  lines.shift(); // Remove first line
  lines.pop(); // Remove last line
  lines.push(""); // Add a trailing newline
  return lines.join("\n");
}
