import type {
  ParserServicesWithTypeInformation,
  TSESLint,
  TSESTree,
} from "@typescript-eslint/utils";
import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import {
  isSymbolFlagSet,
  isTypeFlagSet,
  unionConstituents,
} from "ts-api-utils";
import ts from "typescript";
import {
  checkPropertyOrder,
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
      : getDeclaredPropertyOrder(checker, contextualType, tsNode, node);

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
    : getDeclaredPropertyOrder(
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

function getDeclaredPropertyOrder(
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
    : (getDeclarationPropertyOrder(
        checker,
        typeWithDeclaredProperties,
        tsNode,
        node,
      )
        ?? getMappedPropertyOrder(checker, typeWithDeclaredProperties, node)
        ?? new Map<string, number>());
}

function getMappedPropertyOrder(
  checker: ts.TypeChecker,
  type: ts.Type,
  node: TSESTree.ObjectExpression,
): ReadonlyMap<string, number> | undefined {
  const keyType = getMappedTypeArgument(
    checker,
    type.aliasSymbol,
    type.aliasTypeArguments ?? [],
    "keys",
  );
  const keyDeclarations = keyType?.aliasSymbol?.declarations;
  const keyDeclaration = keyDeclarations?.[0];
  if (
    keyDeclaration === undefined
    || keyDeclarations?.length !== 1
    || !ts.isTypeAliasDeclaration(keyDeclaration)
    || !ts.isUnionTypeNode(keyDeclaration.type)
  ) {
    return undefined;
  }

  const propertyNames: string[] = [];
  for (const member of keyDeclaration.type.types) {
    if (!ts.isLiteralTypeNode(member) || !ts.isStringLiteral(member.literal)) {
      return undefined;
    }

    propertyNames.push(member.literal.text);
  }

  const propertyOrder = getPropertyOrderFromNames(propertyNames);
  return getObjectExpressionPropertyNames(node).every((propertyName) =>
    propertyOrder.has(propertyName),
  )
    ? propertyOrder
    : undefined;
}

function getMappedTypeArgument(
  checker: ts.TypeChecker,
  symbol: ts.Symbol | undefined,
  typeArguments: readonly ts.Type[],
  kind: "keys" | "source",
): ts.Type | undefined {
  const visited = new Set<ts.Symbol>();
  let currentSymbol = symbol;
  let currentTypeArguments = typeArguments;
  while (currentSymbol !== undefined && !visited.has(currentSymbol)) {
    visited.add(currentSymbol);
    if (isSymbolFlagSet(currentSymbol, ts.SymbolFlags.Alias)) {
      currentSymbol = checker.getAliasedSymbol(currentSymbol);
      continue;
    }

    const { declarations } = currentSymbol;
    const declaration = declarations?.[0];
    if (
      declaration === undefined
      || declarations?.length !== 1
      || !ts.isTypeAliasDeclaration(declaration)
    ) {
      return undefined;
    }

    const resolvedTypeArguments = currentTypeArguments;
    const resolveType = (node: ts.TypeNode): ts.Type =>
      resolveAliasTypeArgument(
        checker,
        declaration,
        node,
        resolvedTypeArguments,
      );
    const { type } = declaration;
    if (ts.isTypeReferenceNode(type)) {
      currentSymbol = checker.getSymbolAtLocation(type.typeName);
      currentTypeArguments = type.typeArguments?.map(resolveType) ?? [];
      continue;
    }

    if (!ts.isMappedTypeNode(type) || type.nameType !== undefined) {
      return undefined;
    }

    let argument = type.typeParameter.constraint;
    if (kind === "source") {
      argument =
        type.type !== undefined && ts.isIndexedAccessTypeNode(type.type)
          ? type.type.objectType
          : undefined;
    }
    return argument === undefined ? undefined : resolveType(argument);
  }

  return undefined;
}

function resolveAliasTypeArgument(
  checker: ts.TypeChecker,
  declaration: ts.TypeAliasDeclaration,
  node: ts.TypeNode,
  typeArguments: readonly ts.Type[],
): ts.Type {
  const type = checker.getTypeFromTypeNode(node);
  const parameterIndex = declaration.typeParameters?.findIndex(
    (parameter) => checker.getSymbolAtLocation(parameter.name) === type.symbol,
  );
  return parameterIndex === undefined || parameterIndex === -1
    ? type
    : (typeArguments[parameterIndex] ?? type);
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

interface DeclarationPosition {
  readonly containerKey: string;
  readonly start: number;
}

interface PropertyDeclarationPosition {
  readonly declarationPosition: DeclarationPosition;
  readonly propertyName: string;
}

function getDeclarationPropertyOrder(
  checker: ts.TypeChecker,
  type: ts.Type,
  tsNode: ts.Expression,
  node: TSESTree.ObjectExpression,
): ReadonlyMap<string, number> | undefined {
  const propertyDeclarationPositions: PropertyDeclarationPosition[] = [];

  for (const propertyName of getObjectExpressionPropertyNames(node)) {
    const property = type.getProperty(propertyName);
    const declarationPosition =
      property === undefined
        ? undefined
        : getPropertyDeclarationPosition(property);

    if (declarationPosition === undefined) {
      return undefined;
    }

    propertyDeclarationPositions.push({
      declarationPosition,
      propertyName,
    });
  }

  const firstContainerKey =
    propertyDeclarationPositions.at(0)?.declarationPosition.containerKey;
  if (firstContainerKey === undefined) {
    return undefined;
  }

  const hasMultipleContainers = propertyDeclarationPositions.some(
    ({ declarationPosition }) =>
      declarationPosition.containerKey !== firstContainerKey,
  );
  const containerOrder = hasMultipleContainers
    ? getInheritanceContainerOrder(checker, type)
    : undefined;
  if (
    hasMultipleContainers
    && (containerOrder === undefined
      || propertyDeclarationPositions.some(
        ({ declarationPosition }) =>
          !containerOrder.has(declarationPosition.containerKey),
      ))
  ) {
    return undefined;
  }

  if (firstContainerKey === getContainerKey(tsNode)) {
    return new Map<string, number>();
  }

  const sortedPropertyDeclarationPositions =
    propertyDeclarationPositions.toSorted((a, b) => {
      const containerDifference =
        (containerOrder?.get(a.declarationPosition.containerKey) ?? 0)
        - (containerOrder?.get(b.declarationPosition.containerKey) ?? 0);
      return containerDifference === 0
        ? a.declarationPosition.start - b.declarationPosition.start
        : containerDifference;
    });

  return getPropertyOrderFromNames(
    sortedPropertyDeclarationPositions.map(({ propertyName }) => propertyName),
  );
}

function getInheritanceContainerOrder(
  checker: ts.TypeChecker,
  type: ts.Type,
): ReadonlyMap<string, number> | undefined {
  const containerOrder = new Map<string, number>();
  const visited = new Set<ts.Type>();
  let currentType: ts.Type | undefined = type;

  while (currentType !== undefined) {
    if (visited.has(currentType)) {
      return undefined;
    }

    visited.add(currentType);
    const declarations: readonly ts.Declaration[] | undefined =
      currentType.getSymbol()?.declarations;
    const declaration: ts.Declaration | undefined = declarations?.[0];
    if (declaration === undefined || declarations?.length !== 1) {
      return undefined;
    }

    if (
      ts.isInterfaceDeclaration(declaration)
      || ts.isTypeLiteralNode(declaration)
    ) {
      containerOrder.set(getContainerKey(declaration), containerOrder.size);
      const baseTypes: readonly ts.ExpressionWithTypeArguments[] =
        ts.isInterfaceDeclaration(declaration)
          ? (declaration.heritageClauses?.flatMap((clause) => clause.types)
            ?? [])
          : [];
      if (baseTypes.length > 1) {
        return undefined;
      }

      const baseType = baseTypes[0];
      currentType =
        baseType === undefined
          ? undefined
          : checker.getTypeAtLocation(baseType);
      continue;
    }

    const sourceType = getMappedTypeArgument(
      checker,
      currentType.aliasSymbol,
      currentType.aliasTypeArguments ?? [],
      "source",
    );
    if (
      sourceType === undefined
      || !currentType.getProperties().every((property) => {
        const sourceProperty = sourceType.getProperty(property.getName());
        return (
          property.declarations?.length === 1
          && sourceProperty?.declarations?.length === 1
          && property.declarations[0] === sourceProperty.declarations[0]
        );
      })
    ) {
      return undefined;
    }

    currentType = sourceType;
  }

  return containerOrder;
}

function getPropertyDeclarationPosition(
  property: ts.Symbol,
): DeclarationPosition | undefined {
  if (property.declarations?.length !== 1) {
    return undefined;
  }

  const declaration = property.declarations[0];
  if (declaration === undefined) {
    return undefined;
  }

  return {
    containerKey: getContainerKey(declaration.parent),
    start: declaration.getStart(),
  };
}

function getContainerKey(node: ts.Node): string {
  return `${node.getSourceFile().fileName}:${node.getStart()}:${node.getEnd()}`;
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
