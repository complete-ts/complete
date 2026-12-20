import type { PackageMetadataDependencyLock } from "./interfaces/PackageMetadataDependencyLock.js";

export const PACKAGE_METADATA_JSON = "package-metadata.json";

export const PACKAGE_METADATA_SCHEMA_URL =
  "https://raw.githubusercontent.com/complete-ts/complete/refs/heads/main/packages/complete-cli/schemas/package-metadata-schema.json";

export function createDependencyLock(
  reason: string,
): PackageMetadataDependencyLock {
  return {
    "lock-version": true,
    "lock-reason": reason,
  };
}
