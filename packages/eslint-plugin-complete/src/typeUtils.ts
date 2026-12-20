import {
  isPromiseLike,
  isTypeReferenceType,
} from "@typescript-eslint/type-utils";
import { unionConstituents } from "ts-api-utils";
import type ts from "typescript";

export type MutableCollectionKind = "array" | "map" | "set";

/** The read-only versions are named "ReadonlyArray", "ReadonlyMap", and "ReadonlySet". */
const MUTABLE_COLLECTION_TYPE_NAMES: ReadonlyMap<
  string,
  MutableCollectionKind
> = new Map([
  ["Array", "array"],
  ["Map", "map"],
  ["Set", "set"],
]);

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
): MutableCollectionKind | undefined {
  const typeName = getTypeName(type);
  return typeName === undefined
    ? undefined
    : MUTABLE_COLLECTION_TYPE_NAMES.get(typeName);
}

/**
 * The `getDeclaration` method is typed as returning `ts.SignatureDeclaration`, but it returns
 * undefined for some signatures.
 */
export function getSignatureDeclaration(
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
