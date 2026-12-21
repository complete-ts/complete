import { createWithoutFixer, getCoreRule } from "../coreRules.js";
import { createRule } from "../utils.js";

type Options = [];
type MessageIds = "unnecessaryReturn";

const coreRule = getCoreRule("no-useless-return");

export const noUselessReturn = createRule<Options, MessageIds>({
  name: "no-useless-return",
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallows redundant return statements (with no auto-fixer)",
      recommended: true,
      requiresTypeChecking: false,
    },
    schema: [],
    messages: {
      unnecessaryReturn: "Unnecessary return statement.",
    },
  },
  create: (context, options) => createWithoutFixer(coreRule, context, options),
});
