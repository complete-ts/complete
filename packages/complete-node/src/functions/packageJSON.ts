/**
 * Helper functions for working with
 * [package.json](https://docs.npmjs.com/cli/v10/configuring-npm/package-json) files.
 *
 * @module
 */

import type { ReadonlyRecord } from "complete-common";
import {
  assertDefined,
  assertObject,
  assertString,
  isObject,
} from "complete-common";
import type { DependencyType } from "../types/DependencyType.js";
import { getFilePath } from "./file.js";
import { readFile } from "./readWrite.js";

/**
 * Helper function to asynchronously get a "package.json" file as an object.
 *
 * @param filePathOrDirPath Either the path to a "package.json" file or the path to a directory
 *                          which contains a "package.json" file. If undefined is passed, the
 *                          current working directory will be used.
 * @throws If the "package.json" file cannot be found or is otherwise invalid.
 */
export async function getPackageJSON(
  filePathOrDirPath?: string,
): Promise<Record<string, unknown>> {
  const filePath = await getFilePath("package.json", filePathOrDirPath);
  const packageJSONContents = await readFile(filePath);
  let packageJSON: unknown;
  try {
    packageJSON = JSON.parse(packageJSONContents);
  } catch (error) {
    throw new Error(
      `Failed to parse a "package.json" file at the following path: ${filePath}`,
      { cause: error },
    );
  }

  if (!isObject(packageJSON)) {
    throw new Error(
      `The "package.json" file at the following path is not an object: ${filePath}`,
    );
  }

  return packageJSON;
}

/**
 * Helper function to asynchronously get the "dependencies" or "devDependencies" or
 * "peerDependencies" field from a "package.json" file. If the corresponding field does not exist,
 * `undefined` will be returned.
 *
 * @param filePathOrDirPathOrRecord Either the path to a "package.json" file, the path to a
 *                                 directory which contains a "package.json" file, or a parsed
 *                                 JavaScript object from a JSON file. If undefined is passed, the
 *                                 current working directory will be used.
 * @param dependencyType Optional. The specific dependencies field to get. Defaults to
 *                       "dependencies".
 * @throws If the "package.json" file cannot be found or is otherwise invalid.
 */
export async function getPackageJSONDependencies(
  filePathOrDirPathOrRecord?: string | ReadonlyRecord<string, unknown>,
  dependencyType: DependencyType = "dependencies",
): Promise<Record<string, string> | undefined> {
  const packageJSON = await resolvePackageJSON(filePathOrDirPathOrRecord);
  return getStringRecordField(
    packageJSON,
    dependencyType,
    filePathOrDirPathOrRecord,
  );
}

/**
 * Helper function to asynchronously get an arbitrary string field from a "package.json" file. If
 * the field does not exist, `undefined` will be returned.
 *
 * @param filePathOrDirPathOrRecord Either the path to a "package.json" file, the path to a
 *                                 directory which contains a "package.json" file, or a parsed
 *                                 JavaScript object from a JSON file. If undefined is passed, the
 *                                 current working directory will be used.
 * @param fieldName The name of the field to retrieve.
 * @throws If the "package.json" file cannot be found or the field is not a string.
 */
export async function getPackageJSONField(
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
  fieldName: string,
): Promise<string | undefined> {
  const packageJSON = await resolvePackageJSON(filePathOrDirPathOrRecord);
  return getStringField(packageJSON, fieldName, filePathOrDirPathOrRecord);
}

/**
 * Helper function to asynchronously get an arbitrary string field from a "package.json" file. This
 * will throw an error if the "package.json" file cannot be found or the field does not exist or if
 * the field is not a string.
 *
 * @param filePathOrDirPathOrRecord Either the path to a "package.json" file, the path to a
 *                                 directory which contains a "package.json" file, or a parsed
 *                                 JavaScript object from a JSON file. If undefined is passed, the
 *                                 current working directory will be used.
 * @param fieldName The name of the field to retrieve.
 */
export async function getPackageJSONFieldMandatory(
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
  fieldName: string,
): Promise<string> {
  const packageJSON = await resolvePackageJSON(filePathOrDirPathOrRecord);
  return getMandatoryStringField(
    packageJSON,
    fieldName,
    filePathOrDirPathOrRecord,
  );
}

/**
 * Helper function to asynchronously get N arbitrary string fields from a "package.json" file. This
 * will throw an error if the "package.json" file cannot be found or any of the fields do not exist
 * or any of the fields are not strings.
 *
 * @param filePathOrDirPathOrRecord Either the path to a "package.json" file, the path to a
 *                                 directory which contains a "package.json" file, or a parsed
 *                                 JavaScript object from a JSON file. If undefined is passed, the
 *                                 current working directory will be used.
 * @param fieldNames The names of the fields to retrieve.
 */
export async function getPackageJSONFieldsMandatory<T extends string>(
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
  ...fieldNames: readonly T[]
): Promise<Record<T, string>> {
  const packageJSON = await resolvePackageJSON(filePathOrDirPathOrRecord);

  const fields: Partial<Record<T, string>> = {};

  for (const fieldName of fieldNames) {
    fields[fieldName] = getMandatoryStringField(
      packageJSON,
      fieldName,
      filePathOrDirPathOrRecord,
    );
  }

  return fields as Record<T, string>;
}

/**
 * Helper function to asynchronously get the "scripts" field from a "package.json" file. If the
 * field does not exist, `undefined` will be returned.
 *
 * @param filePathOrDirPathOrRecord Either the path to a "package.json" file, the path to a
 *                                 directory which contains a "package.json" file, or a parsed
 *                                 JavaScript object from a JSON file. If undefined is passed, the
 *                                 current working directory will be used.
 * @throws If the "package.json" file cannot be found or is otherwise invalid.
 */
export async function getPackageJSONScripts(
  filePathOrDirPathOrRecord?: string | ReadonlyRecord<string, unknown>,
): Promise<Record<string, string> | undefined> {
  const packageJSON = await resolvePackageJSON(filePathOrDirPathOrRecord);
  return getStringRecordField(
    packageJSON,
    "scripts",
    filePathOrDirPathOrRecord,
  );
}

/**
 * Helper function to asynchronously get the "version" field from a "package.json" file. This will
 * throw an error if the "package.json" file cannot be found or the "version" field does not exist
 * or the "version" field is not a string.
 *
 * If you want to allow for the "version" field to not exist, use the `getPackageJSONField` helper
 * function instead.
 *
 * @param filePathOrDirPathOrRecord Either the path to a "package.json" file, the path to a
 *                                 directory which contains a "package.json" file, or a parsed
 *                                 JavaScript object from a JSON file. If undefined is passed, the
 *                                 current working directory will be used.
 */
export async function getPackageJSONVersion(
  filePathOrDirPathOrRecord?: string | ReadonlyRecord<string, unknown>,
): Promise<string> {
  return await getPackageJSONFieldMandatory(
    filePathOrDirPathOrRecord,
    "version",
  );
}

/** @see https://bun.com/docs/pm/catalogs */
export async function packageJSONHasCatalog(
  filePathOrDirPathOrRecord?: string | ReadonlyRecord<string, unknown>,
): Promise<boolean> {
  const { workspaces } = await resolvePackageJSON(filePathOrDirPathOrRecord);
  if (!isObject(workspaces)) {
    return false;
  }

  const { catalog } = workspaces;
  return isObject(catalog);
}

/**
 * Helper function to asynchronously check for a "dependencies" or "devDependencies" or
 * "peerDependencies" field from a "package.json" file.
 *
 * @param filePathOrDirPathOrRecord Either the path to a "package.json" file, the path to a
 *                                 directory which contains a "package.json" file, or a parsed
 *                                 JavaScript object from a JSON file. If undefined is passed, the
 *                                 current working directory will be used.
 * @param dependencyName The name of the dependency to check for.
 * @param dependencyType Optional. The specific dependencies field to get. Defaults to
 *                       "dependencies".
 * @throws If the "package.json" file cannot be found or is otherwise invalid.
 */
export async function packageJSONHasDependency(
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
  dependencyName: string,
  dependencyType: DependencyType = "dependencies",
): Promise<boolean> {
  const packageJSONDependencies = await getPackageJSONDependencies(
    filePathOrDirPathOrRecord,
    dependencyType,
  );

  if (packageJSONDependencies === undefined) {
    return false;
  }

  const dependency = packageJSONDependencies[dependencyName];
  return dependency !== undefined;
}

/**
 * Helper function to asynchronously check if a "package.json" file has a particular script. This
 * will throw an error if the "package.json" file cannot be found or is otherwise invalid.
 *
 * @param filePathOrDirPathOrRecord Either the path to a "package.json" file, the path to a
 *                                 directory which contains a "package.json" file, or a parsed
 *                                 JavaScript object from a JSON file. If undefined is passed, the
 *                                 current working directory will be used.
 * @param scriptName The name of the script to check for.
 */
export async function packageJSONHasScript(
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
  scriptName: string,
): Promise<boolean> {
  const scripts = await getPackageJSONScripts(filePathOrDirPathOrRecord);
  if (scripts === undefined) {
    return false;
  }

  const script = scripts[scriptName];
  return script !== undefined;
}

function getErrorMessageSuffix(
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
): string {
  return typeof filePathOrDirPathOrRecord === "string"
    ? `: ${filePathOrDirPathOrRecord}`
    : ".";
}

function getMandatoryStringField(
  packageJSON: ReadonlyRecord<string, unknown>,
  fieldName: string,
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
): string {
  const field = getStringField(
    packageJSON,
    fieldName,
    filePathOrDirPathOrRecord,
  );
  assertDefined(
    field,
    `Failed to find the "${fieldName}" field in a "package.json" file${getErrorMessageSuffix(filePathOrDirPathOrRecord)}`,
  );

  return field;
}

/**
 * Assume that all fields are strings. For objects (like e.g., "dependencies"), other helper
 * functions should be used.
 */
function getStringField(
  packageJSON: ReadonlyRecord<string, unknown>,
  fieldName: string,
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
): string | undefined {
  const field = packageJSON[fieldName];
  if (field === undefined) {
    return undefined;
  }

  assertString(
    field,
    `Failed to parse the "${fieldName}" field as a string in a "package.json" file${getErrorMessageSuffix(filePathOrDirPathOrRecord)}`,
  );

  return field;
}

/** For fields that must be an object containing only string values, like "scripts". */
function getStringRecordField(
  packageJSON: ReadonlyRecord<string, unknown>,
  fieldName: string,
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
): Record<string, string> | undefined {
  const field = packageJSON[fieldName];
  if (field === undefined) {
    return undefined;
  }

  const suffix = getErrorMessageSuffix(filePathOrDirPathOrRecord);

  assertObject(
    field,
    `Failed to parse the "${fieldName}" field as an object in a "package.json" file${suffix}`,
  );

  for (const [key, value] of Object.entries(field)) {
    assertString(
      value,
      `Failed to parse the "${fieldName}" --> "${key}" field as a string in a "package.json" file${suffix}`,
    );
  }

  return field as Record<string, string>;
}

async function resolvePackageJSON(
  filePathOrDirPathOrRecord:
    string | ReadonlyRecord<string, unknown> | undefined,
): Promise<ReadonlyRecord<string, unknown>> {
  return typeof filePathOrDirPathOrRecord === "object"
    ? filePathOrDirPathOrRecord
    : await getPackageJSON(filePathOrDirPathOrRecord);
}
