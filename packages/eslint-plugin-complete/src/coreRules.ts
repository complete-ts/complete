import type { TSESLint } from "@typescript-eslint/utils";

import { builtinRules } from "eslint/use-at-your-own-risk";

type CoreRule = TSESLint.RuleModule<string, readonly unknown[]>;

/** The same approach as "getESLintCoreRule" in "@typescript-eslint/eslint-plugin". */
export function getCoreRule(ruleName: string): CoreRule {
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const coreRule = builtinRules.get(ruleName);
  if (coreRule === undefined) {
    throw new Error(`Failed to find the core ESLint rule: ${ruleName}`);
  }

  return coreRule as unknown as CoreRule;
}

/** Runs a core ESLint rule, but discards the fix of every problem that it reports. */
export function createWithoutFixer<
  MessageIds extends string,
  Options extends readonly unknown[],
>(
  coreRule: CoreRule,
  context: Readonly<TSESLint.RuleContext<MessageIds, Options>>,
  options: Options,
): TSESLint.RuleListener {
  const contextWithoutFixer = Object.create(context, {
    options: {
      value: options,
    },
    report: {
      value: ({
        fix: _fix,
        ...descriptor
      }: TSESLint.ReportDescriptor<MessageIds>) => {
        context.report(descriptor);
      },
    },
  }) as TSESLint.RuleContext<string, readonly unknown[]>;

  return coreRule.create(contextWithoutFixer);
}
