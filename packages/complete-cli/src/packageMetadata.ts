import { assertObject } from "complete-common";
import type { DependencyType } from "complete-node";
import {
  formatWithPrettier,
  getJSONC,
  isFile,
  readFile,
  writeFile,
} from "complete-node";
import { applyEdits, modify } from "jsonc-parser";
import path from "node:path";
import type { PackageMetadataDependencyLock } from "./interfaces/PackageMetadataDependencyLock.js";

export const PACKAGE_METADATA_JSON = "package-metadata.json";

const PACKAGE_METADATA_SCHEMA_URL =
  "https://raw.githubusercontent.com/complete-ts/complete/refs/heads/main/packages/complete-cli/schemas/package-metadata-schema.json";

interface DependencyLockDescription {
  readonly name: string;
  readonly reason: string;
}

function createDependencyLock(reason: string): PackageMetadataDependencyLock {
  return {
    "lock-version": true,
    "lock-reason": reason,
  };
}

/**
 * Adds version locks to the "package-metadata.json" file in the given directory, creating the file
 * if it does not exist.
 *
 * @returns The path to the "package-metadata.json" file.
 */
export async function writePackageMetadataDependencyLocks(
  packageRoot: string,
  dependencyType: DependencyType,
  dependencyLocks: readonly DependencyLockDescription[],
): Promise<string> {
  const packageMetadataPath = path.join(packageRoot, PACKAGE_METADATA_JSON);
  let packageMetadataText = await readPackageMetadataText(packageMetadataPath);

  for (const { name, reason } of dependencyLocks) {
    const edits = modify(
      packageMetadataText,
      [dependencyType, name],
      createDependencyLock(reason),
      {},
    );
    packageMetadataText = applyEdits(packageMetadataText, edits);
  }

  const formattedText = await formatWithPrettier(
    packageMetadataText,
    "json",
    packageRoot,
  );
  await writeFile(packageMetadataPath, formattedText);

  return packageMetadataPath;
}

async function readPackageMetadataText(
  packageMetadataPath: string,
): Promise<string> {
  const packageMetadataExists = await isFile(packageMetadataPath);
  if (!packageMetadataExists) {
    return JSON.stringify({ $schema: PACKAGE_METADATA_SCHEMA_URL });
  }

  const packageMetadata = await getJSONC(packageMetadataPath);
  assertObject(
    packageMetadata,
    `Failed to parse the metadata file at: ${packageMetadataPath}`,
  );

  return await readFile(packageMetadataPath);
}
