import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import ts from "typescript";
import { createRule } from "../utils.js";

export type Options = [];
export type MessageIds = "noArgument";

const JSDOC_EXCEPTION_TAG = "allowEmptyVariadic";

/* eslint-disable perfectionist/sort-sets */
const LOGGER_METHOD_NAMES: ReadonlySet<string> = new Set([
  "trace",
  "debug",
  "info",
  "warn",
  "error",
  "fatal",
]);
/* eslint-enable perfectionist/sort-sets */

export const requireVariadicFunctionArgument = createRule<Options, MessageIds>({
  name: "require-variadic-function-argument",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires that variadic functions must be supplied with at least one argument",
      recommended: true,
      requiresTypeChecking: true,
    },
    schema: [],
    messages: {
      noArgument: "You must pass at least one argument to a variadic function.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);
    const checker = parserServices.program.getTypeChecker();

    return {
      CallExpression(node) {
        const tsNode = parserServices.esTreeNodeToTSNodeMap.get(node);
        const signature = checker.getResolvedSignature(tsNode);
        if (signature === undefined) {
          return;
        }

        const declaration = signature.getDeclaration();
        if (
          // The `getDeclaration` method actually returns `ts.SignatureDeclaration | undefined`, not
          // `ts.SignatureDeclaration`.
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
          declaration === undefined
          || isHardCodedException(node)
          || hasJSDocExceptionTag(checker, declaration)
        ) {
          return;
        }

        const parameters = declaration.parameters.filter(
          (parameter) => !isThisParameter(parameter),
        );

        for (const [i, parameter] of parameters.entries()) {
          if (
            ts.isRestParameter(parameter)
            && checker.isArrayType(checker.getTypeAtLocation(parameter))
            && node.arguments[i] === undefined
          ) {
            context.report({
              loc: node.loc,
              messageId: "noArgument",
            });
          }
        }
      },
    };
  },
});

/** A `this` parameter declares the type of `this`, so a call has no argument for it. */
function isThisParameter(parameter: ts.ParameterDeclaration): boolean {
  return ts.isIdentifier(parameter.name) && parameter.name.text === "this";
}

function isHardCodedException(node: TSESTree.CallExpression): boolean {
  const { callee } = node;
  const methodName = getMethodName(callee) ?? "unknown";

  return (
    isConsoleOrWindowOrLoggerFunction(callee)
    || isTimeoutFunction(callee)
    || LOGGER_METHOD_NAMES.has(methodName)
  );
}

function getMethodName(node: TSESTree.Expression): string | undefined {
  if (node.type !== AST_NODE_TYPES.MemberExpression) {
    return undefined;
  }

  const { property } = node;
  return property.type === AST_NODE_TYPES.Identifier
    ? property.name
    : undefined;
}

/**
 * This rule has a false positive with any logger function. (Both `console.log` and logger functions
 * from logging libraries like Pino and Winston are affected.)
 *
 * e.g., `logger.info("hello world");`
 */
function isConsoleOrWindowOrLoggerFunction(
  callee: TSESTree.Expression,
): boolean {
  if (callee.type !== AST_NODE_TYPES.MemberExpression) {
    return false;
  }

  const { object } = callee;
  return (
    object.type === AST_NODE_TYPES.Identifier
    && (object.name === "console"
      || object.name === "window"
      || object.name === "logger")
  );
}

function isTimeoutFunction(callee: TSESTree.Expression): boolean {
  return (
    callee.type === AST_NODE_TYPES.Identifier
    && (callee.name === "setTimeout" || callee.name === "setInterval")
  );
}

function hasJSDocExceptionTag(
  checker: ts.TypeChecker,
  declaration: ts.SignatureDeclaration,
): boolean {
  const type = checker.getTypeAtLocation(declaration);
  const symbol = type.getSymbol();
  if (symbol === undefined) {
    return false;
  }
  const jsDocTagInfoArray = symbol.getJsDocTags(checker);
  return jsDocTagInfoArray.some(
    (tagInfo) => tagInfo.name === JSDOC_EXCEPTION_TAG,
  );
}
