import type {
  ParserServicesWithTypeInformation,
  TSESLint,
  TSESTree,
} from "@typescript-eslint/utils";
import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import { isTypeFlagSet, unionConstituents } from "ts-api-utils";
import ts from "typescript";
import {
  checkPropertyOrder,
  getDeclaredPropertyOrder,
  getPropertyOrderFromNames,
} from "../sortProperties.js";
import { getResolvedSignatureAndDeclaration } from "../typeUtils.js";
import { createRule, getPropertyName } from "../utils.js";

type Options = [];
type MessageIds = "incorrectAlphabeticalOrder" | "incorrectDeclaredTypeOrder";

type SortKind = "alphabetical" | "declaredType";

interface PropertyOrder {
  readonly kind: SortKind;
  readonly order: ReadonlyMap<string, number>;
}

export const sortObjects = createRule<Options, MessageIds>({
  name: "sort-objects",
  meta: {
    type: "problem",
    docs: {
      description:
        "Requires object properties to match the declared type order or alphabetical order",
      recommended: true,
      requiresTypeChecking: true,
    },
    fixable: "code",
    schema: [],
    messages: {
      incorrectAlphabeticalOrder:
        "Object property `{{ earlierName }}` must be before `{{ laterName }}` to be in alphabetical order.",
      incorrectDeclaredTypeOrder:
        "Object property `{{ earlierName }}` must be before `{{ laterName }}` to match the declared type order.",
    },
  },
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);
    const checker = parserServices.program.getTypeChecker();
    const { sourceCode } = context;

    return {
      ObjectExpression(node) {
        const tsNode = parserServices.esTreeNodeToTSNodeMap.get(node);
        const propertyOrder = getPropertyOrder(
          parserServices,
          checker,
          tsNode,
          node,
        );
        const properties = node.properties.filter(
          (property) => property.type === AST_NODE_TYPES.Property,
        );

        checkPropertyOrder({
          context,
          properties,
          propertyOrder: propertyOrder.order,
          messageId:
            propertyOrder.kind === "alphabetical"
              ? "incorrectAlphabeticalOrder"
              : "incorrectDeclaredTypeOrder",
          fixable: properties.length === node.properties.length,
          getSeparator: (firstProperty, lastProperty) =>
            getSeparator(sourceCode, firstProperty, lastProperty),
        });
      },
    };
  },
});

function getSeparator(
  sourceCode: TSESLint.SourceCode,
  firstProperty: TSESTree.Property,
  lastProperty: TSESTree.Property,
): string {
  const firstLocation = sourceCode.getLocFromIndex(firstProperty.range[0]);
  const lastLocation = sourceCode.getLocFromIndex(lastProperty.range[0]);

  return firstLocation.line === lastLocation.line
    ? ", "
    : `,\n${" ".repeat(firstLocation.column)}`;
}

function getPropertyOrder(
  parserServices: ParserServicesWithTypeInformation,
  checker: ts.TypeChecker,
  tsNode: ts.Expression,
  node: TSESTree.ObjectExpression,
): PropertyOrder {
  const contextualType = checker.getContextualType(tsNode);
  const declaredPropertyOrder =
    contextualType === undefined
      ? new Map<string, number>()
      : getObjectTypePropertyOrder(checker, contextualType, tsNode, node);

  if (declaredPropertyOrder.size > 0) {
    return {
      kind: "declaredType",
      order: declaredPropertyOrder,
    };
  }

  const genericConstraintPropertyOrder = getGenericConstraintPropertyOrder(
    parserServices,
    checker,
    tsNode,
    node,
  );
  if (genericConstraintPropertyOrder.size > 0) {
    return {
      kind: "declaredType",
      order: genericConstraintPropertyOrder,
    };
  }

  return {
    kind: "alphabetical",
    order: getAlphabeticalPropertyOrder(node),
  };
}

function getGenericConstraintPropertyOrder(
  parserServices: ParserServicesWithTypeInformation,
  checker: ts.TypeChecker,
  tsNode: ts.Expression,
  node: TSESTree.ObjectExpression,
): ReadonlyMap<string, number> {
  const parameterDeclaration = getResolvedParameterDeclaration(
    parserServices,
    node,
  );
  const parameterType = parameterDeclaration?.type;
  if (
    parameterDeclaration === undefined
    || parameterType === undefined
    || !ts.isTypeReferenceNode(parameterType)
    || !ts.isIdentifier(parameterType.typeName)
  ) {
    return new Map<string, number>();
  }

  const typeParameterName = parameterType.typeName.text;
  const typeParameterDeclaration =
    parameterDeclaration.parent.typeParameters?.find(
      (typeParameter) => typeParameter.name.text === typeParameterName,
    );
  const constraint = typeParameterDeclaration?.constraint;
  return constraint === undefined
    ? new Map<string, number>()
    : getObjectTypePropertyOrder(
        checker,
        checker.getTypeFromTypeNode(constraint),
        tsNode,
        node,
      );
}

function getResolvedParameterDeclaration(
  parserServices: ParserServicesWithTypeInformation,
  node: TSESTree.ObjectExpression,
): ts.ParameterDeclaration | undefined {
  const { parent } = node;
  if (
    parent.type !== AST_NODE_TYPES.CallExpression
    && parent.type !== AST_NODE_TYPES.NewExpression
  ) {
    return undefined;
  }

  const argumentIndex = parent.arguments.indexOf(node);
  if (argumentIndex === -1) {
    return undefined;
  }

  const resolved = getResolvedSignatureAndDeclaration(parserServices, parent);
  return resolved?.declaration.parameters.at(argumentIndex);
}

function getObjectTypePropertyOrder(
  checker: ts.TypeChecker,
  type: ts.Type,
  tsNode: ts.Expression,
  node: TSESTree.ObjectExpression,
): ReadonlyMap<string, number> {
  const typeWithDeclaredProperties = getTypeWithDeclaredProperties(
    checker,
    type,
    tsNode,
    node,
  );
  return typeWithDeclaredProperties === undefined
    ? new Map<string, number>()
    : getDeclaredPropertyOrder(
        checker,
        typeWithDeclaredProperties,
        getObjectExpressionPropertyNames(node),
        tsNode,
      );
}

function getTypeWithDeclaredProperties(
  checker: ts.TypeChecker,
  type: ts.Type,
  tsNode: ts.Expression,
  node: TSESTree.ObjectExpression,
): ts.Type | undefined {
  const objectTypes = unionConstituents(type).filter(
    isObjectTypeWithProperties,
  );
  if (objectTypes.length === 1) {
    return objectTypes[0];
  }

  const matchingObjectTypes = objectTypes.filter((objectType) =>
    hasAllObjectExpressionProperties(objectType, node),
  );

  if (matchingObjectTypes.length === 1) {
    return matchingObjectTypes[0];
  }

  const actualType = checker.getTypeAtLocation(tsNode);
  const assignableObjectTypes = matchingObjectTypes.filter((objectType) =>
    checker.isTypeAssignableTo(actualType, objectType),
  );

  return assignableObjectTypes.length === 1
    ? assignableObjectTypes[0]
    : undefined;
}

function isObjectTypeWithProperties(type: ts.Type): boolean {
  return (
    (isTypeFlagSet(type, ts.TypeFlags.Object)
      || isTypeFlagSet(type, ts.TypeFlags.Intersection))
    && type.getProperties().length > 0
  );
}

function hasAllObjectExpressionProperties(
  type: ts.Type,
  node: TSESTree.ObjectExpression,
): boolean {
  for (const property of node.properties) {
    if (property.type === AST_NODE_TYPES.SpreadElement) {
      continue;
    }

    const propertyName = getPropertyName(property);
    if (propertyName === undefined) {
      continue;
    }

    if (type.getProperty(propertyName) === undefined) {
      return false;
    }
  }

  return true;
}

function getObjectExpressionPropertyNames(
  node: TSESTree.ObjectExpression,
): readonly string[] {
  return node.properties
    .filter((property) => property.type !== AST_NODE_TYPES.SpreadElement)
    .map((property) => getPropertyName(property))
    .filter((propertyName) => propertyName !== undefined);
}

function getAlphabeticalPropertyOrder(
  node: TSESTree.ObjectExpression,
): ReadonlyMap<string, number> {
  const propertyNames = getObjectExpressionPropertyNames(node).toSorted(
    (a, b) => a.localeCompare(b),
  );

  return getPropertyOrderFromNames(propertyNames);
}
