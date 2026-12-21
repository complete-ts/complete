import { createWithoutFixer, getCoreRule } from "../coreRules.js";
import { createRule } from "../utils.js";

type Options = [
  {
    destructuring?: "all" | "any";
    ignoreReadBeforeAssign?: boolean;
  },
];
type MessageIds = "useConst";

const coreRule = getCoreRule("prefer-const");

export const preferConst = createRule<Options, MessageIds>({
  name: "prefer-const",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Requires `const` declarations for variables that are never reassigned after declared (with no auto-fixer)",
      recommended: true,
      requiresTypeChecking: false,
    },
    schema: coreRule.meta.schema,
    defaultOptions: [
      {
        destructuring: "any",
        ignoreReadBeforeAssign: false,
      },
    ],
    messages: {
      useConst: "'{{name}}' is never reassigned. Use 'const' instead.",
    },
  },
  create: (context, options) => createWithoutFixer(coreRule, context, options),
});
