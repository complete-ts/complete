import {
  isPromiseLike,
  isTypeReferenceType,
} from "@typescript-eslint/type-utils";
import type {
  ParserServicesWithTypeInformation,
  TSESTree,
} from "@typescript-eslint/utils";
import { unionConstituents } from "ts-api-utils";
import ts from "typescript";

export type CollectionKind = "array" | "map" | "set";

interface Collection {
  readonly kind: CollectionKind;
  readonly readonly: boolean;
}

const COLLECTION_TYPE_NAMES: ReadonlyMap<string, Collection> = new Map([
  [
    "Array",
    {
      kind: "array",
      readonly: false,
    },
  ],
  [
    "Map",
    {
      kind: "map",
      readonly: false,
    },
  ],
  [
    "ReadonlyArray",
    {
      kind: "array",
      readonly: true,
    },
  ],
  [
    "ReadonlyMap",
    {
      kind: "map",
      readonly: true,
    },
  ],
  [
    "ReadonlySet",
    {
      kind: "set",
      readonly: true,
    },
  ],
  [
    "Set",
    {
      kind: "set",
      readonly: false,
    },
  ],
]);

/** Matches both the mutable and the read-only versions of an array, a map, or a set. */
export function getCollection(type: ts.Type): Collection | undefined {
  const typeName = getTypeName(type);
  return typeName === undefined
    ? undefined
    : COLLECTION_TYPE_NAMES.get(typeName);
}

/** If the type is a `Promise`, this will unwrap it. */
export function getRealType(program: ts.Program, type: ts.Type): ts.Type {
  if (
    isPromiseLike(program, type)
    && isTypeReferenceType(type)
    && type.typeArguments !== undefined
  ) {
    const typeArgument = type.typeArguments[0];
    if (typeArgument !== undefined) {
      return typeArgument;
    }
  }

  return type;
}

export function getMutableCollectionKind(
  type: ts.Type,
): CollectionKind | undefined {
  const collection = getCollection(type);
  return collection === undefined || collection.readonly
    ? undefined
    : collection.kind;
}

/**
 * Gets the signature that the type checker chose for a call, along with the function declaration
 * that it came from.
 */
export function getResolvedSignatureAndDeclaration(
  parserServices: ParserServicesWithTypeInformation,
  node: TSESTree.CallExpression | TSESTree.NewExpression,
):
  | {
      readonly signature: ts.Signature;
      readonly declaration: ts.SignatureDeclaration;
    }
  | undefined {
  const checker = parserServices.program.getTypeChecker();
  const tsNode = parserServices.esTreeNodeToTSNodeMap.get(node);
  const signature = checker.getResolvedSignature(tsNode);
  if (signature === undefined) {
    return undefined;
  }

  const declaration = getSignatureDeclaration(signature);
  return declaration === undefined
    ? undefined
    : {
        signature,
        declaration,
      };
}

/** Gets the return type of every call signature of the node. */
export function getReturnTypes(
  parserServices: ParserServicesWithTypeInformation,
  node: TSESTree.Node,
): readonly ts.Type[] {
  const type = parserServices.getTypeAtLocation(node);
  return type.getCallSignatures().map((signature) => signature.getReturnType());
}

/**
 * The `getDeclaration` method is typed as returning `ts.SignatureDeclaration`, but it returns
 * undefined for some signatures.
 */
function getSignatureDeclaration(
  signature: ts.Signature,
): ts.SignatureDeclaration | undefined {
  return signature.getDeclaration();
}

export function getTypeName(type: ts.Type): string | undefined {
  const escapedName = type.getSymbol()?.escapedName as string | undefined;
  if (escapedName !== undefined && escapedName !== "__type") {
    return escapedName;
  }

  const aliasSymbolName = type.aliasSymbol?.getName();
  if (aliasSymbolName !== undefined) {
    return aliasSymbolName;
  }

  // The above checks do not work with boolean values.
  if ("intrinsicName" in type) {
    const { intrinsicName } = type;
    if (typeof intrinsicName === "string" && intrinsicName !== "") {
      return intrinsicName;
    }
  }

  return undefined;
}

/** A `this` parameter declares the type of `this`, so a call has no argument for it. */
export function isThisParameter(parameter: ts.ParameterDeclaration): boolean {
  return ts.isIdentifier(parameter.name) && parameter.name.text === "this";
}

/**
 * Checks if the given type is either an array/tuple type, or a union made up solely of array/tuple
 * types.
 *
 * Based on the `isTypeArrayTypeOrUnionOfArrayTypes` from `typescript-eslint`, but modified to also
 * match tuples.
 */
export function isTypeArrayTupleTypeOrUnionOfArrayTupleTypes(
  type: ts.Type,
  checker: ts.TypeChecker,
): boolean {
  return unionConstituents(type).every(
    (t) => checker.isArrayType(t) || checker.isTupleType(t),
  );
}

/**
 * Unlike the `isTypeFlagSet` function from `ts-api-utils`, this checks the flags of every union
 * constituent and accepts a composition of more than one flag.
 */
export function isTypeFlagSetInUnion(
  type: ts.Type,
  flagsToCheck: number | ts.TypeFlags,
): boolean {
  return unionConstituents(type).some((t) => (t.flags & flagsToCheck) !== 0);
}
