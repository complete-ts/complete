/**
 * Helper functions for updating dependencies within a [monorepo](https://monorepo.tools/).
 *
 * @module
 */

import type { ReadonlyRecord } from "complete-common";
import {
  assertDefined,
  assertString,
  filterMapAsync,
  isObject,
  mapAsync,
} from "complete-common";
import path from "node:path";
import { DEPENDENCY_TYPES_TO_CHECK, getPackageRoot } from "../internal.js";
import type { DependencyType } from "../types/DependencyType.js";
import { isFile } from "./file.js";
import { getMonorepoPackageNames } from "./monorepo.js";
import {
  getPackageJSON,
  getPackageJSONDependencies,
  packageJSONHasCatalog,
} from "./packageJSON.js";
import { writeFile } from "./readWrite.js";
import { updatePackageJSONDependencies } from "./update.js";

interface PendingUpdate {
  readonly depType: DependencyType;
  readonly depName: string;
  readonly newVersion: string;
}

/**
 * Helper function to:
 *
 * - Check if all of the dependencies in the monorepo children "package.json" files are up to date.
 * - Check if all of the dependencies in the monorepo children "package.json" files are non-exact.
 * - Check if any dependencies in the monorepo root "package.json" are unused.
 *
 * This is intended to be called in a monorepo lint script. It will throw an error if discrepancies
 * are found.
 *
 * Note that this function is not needed if the monorepo is using the pnpm or bun "catalog" feature,
 * since that will automatically keep package dependencies in-sync.
 *
 * @param monorepoRoot The full path to the monorepo root directory.
 * @throws If one or more child "package.json" files are out of sync.
 */
export async function lintMonorepoPackageJSONs(
  monorepoRoot: string,
): Promise<void> {
  const valid = await updatePackageJSONDependenciesMonorepoChildren(
    monorepoRoot,
    true,
  );
  if (!valid) {
    throw new Error('One or more child "package.json" files are out of sync.');
  }
}

/**
 * Helper function to update the dependencies in all of the monorepo "package.json" files. If there
 * are any updates, the package manager used in the project will be automatically invoked to install
 * them.
 *
 * (This is only useful in monorepos that do not use the "catalog" feature to consolidate dependency
 * versions. For those cases, the `updatePackageJSONDependencies` function should be used, since it
 * properly handles workspaces.)
 *
 * This function attempts to find the monorepo root directory automatically based on searching
 * backwards from the file of the calling function.
 *
 * Under the hood, this function calls the `updatePackageJSONDependencies` and
 * `updatePackageJSONDependenciesMonorepoChildren` helper functions.
 *
 * If you need to check to see if the monorepo dependencies are up to date in a lint script, then
 * use the `lintMonorepoPackageJSONs` function instead.
 *
 * @param importMetaDirname The value of `import.meta.dirname` (so that this function can find the
 *                          package root).
 * @param packagesWithoutCooldown Optional. Package names that should be updated without applying
 *                                the dependency cooldown.
 * @returns Whether any "package.json" files were changed.
 */
export async function updatePackageJSONDependenciesMonorepo(
  importMetaDirname: string,
  packagesWithoutCooldown: readonly string[] = [],
): Promise<boolean> {
  const monorepoRoot = await getPackageRoot(importMetaDirname);

  // First, update the main "package.json" at the root of the monorepo.
  const monorepoPackageJSONChanged = await updatePackageJSONDependencies(
    monorepoRoot,
    true,
    false,
    packagesWithoutCooldown,
  );

  // Second, check to see if child "package.json" dependencies are up to date.
  const zeroFilesChanged =
    await updatePackageJSONDependenciesMonorepoChildren(monorepoRoot);

  return monorepoPackageJSONChanged || !zeroFilesChanged;
}

/**
 * Helper function to only update the dependencies in the "package.json" files of the sub-packages
 * of a monorepo.
 *
 * This will update both the normal dependencies (to match what is in the monorepo root
 * "package.json") and the monorepo dependencies (to be what is listed in the "version" field of the
 * respective "package.json" file).
 *
 * This function is called by the `updatePackageJSONDependenciesMonorepo` script.
 *
 * If you need to check to see if the monorepo dependencies are up to date in a lint script, then
 * use the `lintMonorepoPackageJSONs` function instead.
 *
 * Note that this function will be a no-op if the "package.json" file is found to contain a catalog.
 *
 * @param monorepoRoot The full path to the monorepo root directory.
 * @param dryRun Optional. If true, will not modify the "package.json" files. Defaults to false.
 * @returns Whether all of the "package.json" files were valid.
 * @throws If one or more monorepo dependencies are unused.
 */
export async function updatePackageJSONDependenciesMonorepoChildren(
  monorepoRoot: string,
  dryRun = false,
): Promise<boolean> {
  // If this monorepo uses the "catalog" feature of bun, then we do not need to do anything, because
  // presumably all of the dependencies are specified as "catalog:".
  const monorepoPackageJSONPath = path.join(monorepoRoot, "package.json");
  const monorepoUsesCatalog = await packageJSONHasCatalog(
    monorepoPackageJSONPath,
  );
  if (monorepoUsesCatalog) {
    return true;
  }

  // First, get and validate the root monorepo "package.json" file.
  const monorepoDependencies = await getPackageJSONDependencies(monorepoRoot);
  assertDefined(
    monorepoDependencies,
    `The "${monorepoPackageJSONPath}" file does not have a "dependencies" field.`,
  );

  // Second, get the child "package.json" files.
  const monorepoPackageNames = await getMonorepoPackageNames(monorepoRoot);
  const childPackageJSONMap = await getMonorepoChildPackageJSONMap(
    monorepoRoot,
    monorepoPackageNames,
  );

  // Third, validate that all of the root monorepo dependencies are being used.
  const monorepoDepsUsed = isAllMonorepoDepsUsed(
    monorepoDependencies,
    childPackageJSONMap,
  );
  if (!monorepoDepsUsed) {
    throw new Error("One or more monorepo dependencies are unused.");
  }

  // Fourth, validate the child "package.json" files.
  const pendingPackageJSONUpdates = new Map<string, PendingUpdate[]>();
  let valid = true;

  for (const [childPackageName, childPackageJSON] of childPackageJSONMap) {
    for (const depType of DEPENDENCY_TYPES_TO_CHECK) {
      const childDependencies = childPackageJSON[depType];
      if (!isObject(childDependencies)) {
        continue;
      }

      for (const [depName, depVersion] of Object.entries(childDependencies)) {
        assertString(
          depVersion,
          `The child package dependency value of "${childPackageName} --> ${depName}" is not a string: ${depVersion}`,
        );

        if (depVersion.startsWith("^")) {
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
          childPackageJSONMap,
        );
        if (depVersion === expectedVersion) {
          continue;
        }

        valid = false;

        if (dryRun) {
          console.log(
            `A dependency is out of date in "${childPackageName}": ${depName} - ${depVersion} --> ${expectedVersion}`,
          );
        } else {
          addPendingUpdate(pendingPackageJSONUpdates, childPackageName, {
            depType,
            depName,
            newVersion: expectedVersion,
          });
        }
      }
    }
  }

  // Update the "package.json" files to fix the discrepancies that we found above.
  if (!dryRun) {
    const entries = pendingPackageJSONUpdates.entries().toArray();
    await mapAsync(entries, async ([packageName, updates]) => {
      const oldPackageJSON = childPackageJSONMap.get(packageName);
      assertDefined(
        oldPackageJSON,
        `Failed to find the "package.json" file for: ${packageName}`,
      );
      const packageJSON: Record<string, unknown> = { ...oldPackageJSON };

      for (const update of updates) {
        const { depType, depName, newVersion } = update;
        const dependencies = packageJSON[depType];
        if (!isObject(dependencies)) {
          throw new Error(
            `The "package.json" file for "${packageName}" does not have a valid field for: ${depType}`,
          );
        }

        const oldVersion = dependencies[depName];
        packageJSON[depType] = {
          ...dependencies,
          [depName]: newVersion,
        };

        console.log(
          `Updated "${packageName}": ${depName} - ${oldVersion} --> ${newVersion}`,
        );
      }

      const childPackageJSONPath = path.join(
        monorepoRoot,
        "packages",
        packageName,
        "package.json",
      );

      const packageJSONString = `${JSON.stringify(packageJSON, undefined, 2)}\n`; // Prettify it.
      await writeFile(childPackageJSONPath, packageJSONString);
    });
  }

  return valid;
}

function addPendingUpdate(
  // eslint-disable-next-line complete/prefer-readonly-parameter-types
  pendingPackageJSONUpdates: Map<string, PendingUpdate[]>,
  packageName: string,
  pendingUpdate: PendingUpdate,
) {
  let updates = pendingPackageJSONUpdates.get(packageName);
  if (updates === undefined) {
    updates = [];
    pendingPackageJSONUpdates.set(packageName, updates);
  }

  updates.push(pendingUpdate);
}

/**
 * If the dependency is a monorepo package, then the expected version is in the "version" field of
 * that package's "package.json" file. Otherwise, the expected version is in the root monorepo
 * "package.json" file.
 */
function getExpectedVersion(
  depName: string,
  monorepoDependencies: ReadonlyRecord<string, string>,
  childPackageJSONMap: ReadonlyMap<string, ReadonlyRecord<string, unknown>>,
): string {
  const otherPackageJSON = childPackageJSONMap.get(depName);

  if (otherPackageJSON === undefined) {
    const monorepoVersion = monorepoDependencies[depName];
    if (monorepoVersion === undefined) {
      throw new Error(
        `The monorepo package dependency of "${depName}" does not exist.`,
      );
    }

    return monorepoVersion;
  }

  const { version } = otherPackageJSON;
  assertString(
    version,
    `The "version" property of the "${depName}" package is not a string: ${version}`,
  );

  return version;
}

async function getMonorepoChildPackageJSONMap(
  monorepoRoot: string,
  monorepoPackageNames: readonly string[],
): Promise<ReadonlyMap<string, ReadonlyRecord<string, unknown>>> {
  const childPackageJSONEntries = await filterMapAsync(
    monorepoPackageNames,
    async (
      monorepoPackageName,
    ): Promise<
      readonly [string, ReadonlyRecord<string, unknown>] | undefined
    > => {
      const childPackagePath = path.join(
        monorepoRoot,
        "packages",
        monorepoPackageName,
      );

      const childPackageJSONPath = path.join(childPackagePath, "package.json");
      const childPackageJSONExists = await isFile(childPackageJSONPath);
      return childPackageJSONExists
        ? [monorepoPackageName, await getPackageJSON(childPackagePath)]
        : undefined;
    },
  );

  return new Map(childPackageJSONEntries);
}

function isAllMonorepoDepsUsed(
  monorepoDependencies: ReadonlyRecord<string, unknown>,
  childPackageJSONMap: ReadonlyMap<string, ReadonlyRecord<string, unknown>>,
): boolean {
  // First, create a set of every dependency that is being used by all child packages.
  const usedDependencies = new Set<string>();

  for (const childPackageJSON of childPackageJSONMap.values()) {
    for (const dependencyType of DEPENDENCY_TYPES_TO_CHECK) {
      const dependencies = childPackageJSON[dependencyType];
      if (!isObject(dependencies)) {
        continue;
      }

      for (const depName of Object.keys(dependencies)) {
        usedDependencies.add(depName);
      }
    }
  }

  // Second, use the set to check for unused dependencies.
  let allDepsUsed = true;
  for (const depName of Object.keys(monorepoDependencies)) {
    if (usedDependencies.has(depName)) {
      continue;
    }

    allDepsUsed = false;
    console.error(`Monorepo dependency is unused: ${depName}`);
  }

  return allDepsUsed;
}
