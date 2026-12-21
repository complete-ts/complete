import type { ReadonlyRecord } from "complete-common";
import { assertString, isObject } from "complete-common";
import { DEPENDENCY_TYPES_TO_CHECK } from "./internal.js";
import type { DependencyType } from "./types/DependencyType.js";

export interface PendingUpdate {
  readonly depType: DependencyType;
  readonly depName: string;
  readonly oldVersion: string;
  readonly newVersion: string;
}

/**
 * The keys of maps that contain this interface are the "name" fields of the "package.json" files.
 */
export interface MonorepoChildPackage {
  readonly packageJSONPath: string;
  readonly packageJSON: ReadonlyRecord<string, unknown>;
}

const NON_EXACT_VERSION_PREFIXES = ["^", "~"] as const;

/**
 * Helper function to compute the dependency updates that are needed for the "package.json" files of
 * the children of a monorepo. Only children that need at least one update are included in the
 * returned map.
 *
 * @throws If a child dependency is non-exact or if an expected version cannot be found.
 */
export function getMonorepoChildPendingUpdates(
  monorepoDependencies: ReadonlyRecord<string, string>,
  childPackageMap: ReadonlyMap<string, MonorepoChildPackage>,
): ReadonlyMap<string, readonly PendingUpdate[]> {
  const pendingUpdatesMap = new Map<string, readonly PendingUpdate[]>();

  for (const [childPackageName, { packageJSON }] of childPackageMap) {
    const pendingUpdates: PendingUpdate[] = [];

    for (const depType of DEPENDENCY_TYPES_TO_CHECK) {
      const childDependencies = packageJSON[depType];
      if (!isObject(childDependencies)) {
        continue;
      }

      for (const [depName, depVersion] of Object.entries(childDependencies)) {
        assertString(
          depVersion,
          `The child package dependency value of "${childPackageName} --> ${depName}" is not a string: ${depVersion}`,
        );

        if (
          NON_EXACT_VERSION_PREFIXES.some((prefix) =>
            depVersion.startsWith(prefix),
          )
        ) {
          throw new Error(
            `A dependency is non-exact in "${childPackageName}": ${depName} - ${depVersion}`,
          );
        }

        // Skip checking packages on the local file system.
        if (depVersion.startsWith("file:")) {
          continue;
        }

        const expectedVersion = getExpectedVersion(
          depName,
          monorepoDependencies,
          childPackageMap,
        );
        if (depVersion !== expectedVersion) {
          pendingUpdates.push({
            depType,
            depName,
            oldVersion: depVersion,
            newVersion: expectedVersion,
          });
        }
      }
    }

    if (pendingUpdates.length > 0) {
      pendingUpdatesMap.set(childPackageName, pendingUpdates);
    }
  }

  return pendingUpdatesMap;
}

/**
 * Helper function to get a copy of a "package.json" object with the provided dependency updates
 * applied.
 *
 * @throws If a dependency field that needs to be updated does not exist.
 */
export function applyPendingUpdates(
  packageName: string,
  packageJSON: ReadonlyRecord<string, unknown>,
  pendingUpdates: readonly PendingUpdate[],
): Record<string, unknown> {
  const newPackageJSON: Record<string, unknown> = { ...packageJSON };

  for (const { depType, depName, newVersion } of pendingUpdates) {
    const dependencies = newPackageJSON[depType];
    if (!isObject(dependencies)) {
      throw new Error(
        `The "package.json" file for "${packageName}" does not have a valid field for: ${depType}`,
      );
    }

    newPackageJSON[depType] = {
      ...dependencies,
      [depName]: newVersion,
    };
  }

  return newPackageJSON;
}

/**
 * If the dependency is a monorepo package, then the expected version is in the "version" field of
 * that package's "package.json" file. Otherwise, the expected version is in the root monorepo
 * "package.json" file.
 */
export function getExpectedVersion(
  depName: string,
  monorepoDependencies: ReadonlyRecord<string, string>,
  childPackageMap: ReadonlyMap<string, MonorepoChildPackage>,
): string {
  const otherPackage = childPackageMap.get(depName);

  if (otherPackage === undefined) {
    const monorepoVersion = monorepoDependencies[depName];
    if (monorepoVersion === undefined) {
      throw new Error(
        `The monorepo package dependency of "${depName}" does not exist.`,
      );
    }

    return monorepoVersion;
  }

  const { version } = otherPackage.packageJSON;
  assertString(
    version,
    `The "version" property of the "${depName}" package is not a string: ${version}`,
  );

  return version;
}

/** Helper function to get the root monorepo dependencies that no child package uses. */
export function getUnusedMonorepoDependencies(
  monorepoDependencies: ReadonlyRecord<string, unknown>,
  childPackageMap: ReadonlyMap<string, MonorepoChildPackage>,
): readonly string[] {
  const usedDependencies = new Set<string>();

  for (const { packageJSON } of childPackageMap.values()) {
    for (const dependencyType of DEPENDENCY_TYPES_TO_CHECK) {
      const dependencies = packageJSON[dependencyType];
      if (!isObject(dependencies)) {
        continue;
      }

      for (const depName of Object.keys(dependencies)) {
        usedDependencies.add(depName);
      }
    }
  }

  return Object.keys(monorepoDependencies).filter(
    (depName) => !usedDependencies.has(depName),
  );
}
