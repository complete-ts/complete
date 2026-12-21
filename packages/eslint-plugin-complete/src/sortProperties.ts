import type { TSESLint, TSESTree } from "@typescript-eslint/utils";
import { isSymbolFlagSet } from "ts-api-utils";
import ts from "typescript";
import { getPropertyName } from "./utils.js";

interface SortableProperty {
  readonly order: number;
  readonly property: TSESTree.Property;
}

// eslint-disable-next-line complete/type-declaration-immutability
interface CheckPropertyOrderOptions<MessageIds extends string> {
  readonly context: Readonly<TSESLint.RuleContext<MessageIds, []>>;
  readonly properties: readonly TSESTree.Property[];
  readonly propertyOrder: ReadonlyMap<string, number>;
  readonly messageId: MessageIds;

  /** False if the properties cannot be reordered, such as when they are mixed with spreads. */
  readonly fixable: boolean;

  readonly getSeparator: (
    firstProperty: TSESTree.Property,
    lastProperty: TSESTree.Property,
  ) => string;
}

/** Maps each name to its index, ignoring duplicate names. */
export function getPropertyOrderFromNames(
  propertyNames: readonly string[],
): ReadonlyMap<string, number> {
  const propertyOrder = new Map<string, number>();
  for (const propertyName of propertyNames) {
    if (!propertyOrder.has(propertyName)) {
      propertyOrder.set(propertyName, propertyOrder.size);
    }
  }

  return propertyOrder;
}

/**
 * Gets the order in which a type declares the given properties. Properties that are inherited from
 * a base interface come after the properties of the derived interface. Returns an empty map if the
 * order cannot be determined or if the properties are declared by `ownContainer` itself.
 */
export function getDeclaredPropertyOrder(
  checker: ts.TypeChecker,
  type: ts.Type,
  propertyNames: readonly string[],
  ownContainer: ts.Node,
): ReadonlyMap<string, number> {
  return (
    getDeclarationPropertyOrder(checker, type, propertyNames, ownContainer)
    ?? getMappedPropertyOrder(checker, type, propertyNames)
    ?? new Map<string, number>()
  );
}

/** Reports the first property that is out of order, with a fix that sorts all of the properties. */
export function checkPropertyOrder<MessageIds extends string>({
  context,
  properties,
  propertyOrder,
  messageId,
  fixable,
  getSeparator,
}: CheckPropertyOrderOptions<MessageIds>): void {
  let highestSeenOrder = -1;
  let highestSeenName: string | undefined;

  for (const property of properties) {
    const propertyName = getPropertyName(property);
    if (propertyName === undefined) {
      continue;
    }

    const order = propertyOrder.get(propertyName);
    if (order === undefined) {
      continue;
    }

    if (highestSeenName !== undefined && order < highestSeenOrder) {
      const replacement = fixable
        ? getReplacement(
            context.sourceCode,
            properties,
            propertyOrder,
            getSeparator,
          )
        : undefined;

      context.report({
        data: {
          earlierName: propertyName,
          laterName: highestSeenName,
        },
        messageId,
        node: property.key,
        ...(replacement !== undefined && {
          fix(fixer) {
            const [range, replacementText] = replacement;
            return fixer.replaceTextRange(range, replacementText);
          },
        }),
      });
      return;
    }

    highestSeenOrder = order;
    highestSeenName = propertyName;
  }
}

function getReplacement(
  sourceCode: Readonly<TSESLint.SourceCode>,
  properties: readonly TSESTree.Property[],
  propertyOrder: ReadonlyMap<string, number>,
  getSeparator: CheckPropertyOrderOptions<string>["getSeparator"],
): [range: TSESTree.Range, replacementText: string] | undefined {
  const sortableProperties: SortableProperty[] = [];

  for (const property of properties) {
    const propertyName = getPropertyName(property);
    const order =
      propertyName === undefined ? undefined : propertyOrder.get(propertyName);
    if (order === undefined) {
      return undefined;
    }

    sortableProperties.push({
      order,
      property,
    });
  }

  const firstProperty = sortableProperties.at(0)?.property;
  const lastProperty = sortableProperties.at(-1)?.property;
  if (firstProperty === undefined || lastProperty === undefined) {
    return undefined;
  }

  const range: TSESTree.Range = [firstProperty.range[0], lastProperty.range[1]];
  if (hasCommentInRange(sourceCode, range)) {
    return undefined;
  }

  const replacementText = sortableProperties
    .toSorted((a, b) => a.order - b.order)
    .map(({ property }) => sourceCode.getText(property))
    .join(getSeparator(firstProperty, lastProperty));

  return [range, replacementText];
}

/** Unlike `sourceCode.commentsExistBetween`, this includes comments inside of the outer nodes. */
function hasCommentInRange(
  sourceCode: Readonly<TSESLint.SourceCode>,
  range: TSESTree.Range,
): boolean {
  return sourceCode
    .getAllComments()
    .some(
      (comment) => comment.range[0] >= range[0] && comment.range[1] <= range[1],
    );
}

function getMappedPropertyOrder(
  checker: ts.TypeChecker,
  type: ts.Type,
  propertyNames: readonly string[],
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

  const keyNames: string[] = [];
  for (const member of keyDeclaration.type.types) {
    if (!ts.isLiteralTypeNode(member) || !ts.isStringLiteral(member.literal)) {
      return undefined;
    }

    keyNames.push(member.literal.text);
  }

  const propertyOrder = getPropertyOrderFromNames(keyNames);
  return propertyNames.every((propertyName) => propertyOrder.has(propertyName))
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
  propertyNames: readonly string[],
  ownContainer: ts.Node,
): ReadonlyMap<string, number> | undefined {
  const propertyDeclarationPositions: PropertyDeclarationPosition[] = [];

  for (const propertyName of propertyNames) {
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

  if (firstContainerKey === getContainerKey(ownContainer)) {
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
