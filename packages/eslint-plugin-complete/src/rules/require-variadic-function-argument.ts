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

/** Calling `element.replaceChildren()` with no arguments removes every child of the element. */
const REPLACE_CHILDREN_METHOD_NAME = "replaceChildren";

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

        // When a rest parameter follows other parameters, its arguments are optional extras.
        const [parameter, ...otherParameters] = parameters;
        if (
          parameter !== undefined
          && otherParameters.length === 0
          && ts.isRestParameter(parameter)
          && isArrayOfSpecificType(
            checker,
            checker.getTypeAtLocation(parameter),
          )
          && node.arguments.length === 0
        ) {
          context.report({
            loc: node.loc,
            messageId: "noArgument",
          });
        }
      },
    };
  },
});

/** A `this` parameter declares the type of `this`, so a call has no argument for it. */
function isThisParameter(parameter: ts.ParameterDeclaration): boolean {
  return ts.isIdentifier(parameter.name) && parameter.name.text === "this";
}

/**
 * A tuple or a type parameter already limits the number of arguments, and `any[]` or `unknown[]`
 * accepts anything, including nothing.
 */
function isArrayOfSpecificType(
  checker: ts.TypeChecker,
  type: ts.Type,
): boolean {
  if (!checker.isArrayType(type)) {
    return false;
  }

  const elementType = checker.getIndexTypeOfType(type, ts.IndexKind.Number);
  return (
    elementType !== undefined
    && (elementType.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) === 0
  );
}

function isHardCodedException(node: TSESTree.CallExpression): boolean {
  const { callee } = node;
  const methodName = getMethodName(callee) ?? "unknown";

  return (
    isConsoleOrWindowOrLoggerFunction(callee)
    || LOGGER_METHOD_NAMES.has(methodName)
    || methodName === REPLACE_CHILDREN_METHOD_NAME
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
