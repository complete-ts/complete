import type { TSESLint, TSESTree } from "@typescript-eslint/utils";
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
