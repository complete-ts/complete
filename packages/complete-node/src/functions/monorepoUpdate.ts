/**
 * Helper functions for updating dependencies within a [monorepo](https://monorepo.tools/).
 *
 * @module
 */

import {
  assertDefined,
  assertStringNotEmpty,
  filterMapAsync,
  mapAsync,
} from "complete-common";
import path from "node:path";
import { getPackageRoot } from "../internal.js";
import type {
  MonorepoChildPackage,
  PendingUpdate,
} from "../monorepoChildUpdates.js";
import {
  applyPendingUpdates,
  getMonorepoChildPendingUpdates,
  getUnusedMonorepoDependencies,
} from "../monorepoChildUpdates.js";
import { isFile } from "./file.js";
import { getMonorepoPackageNames } from "./monorepo.js";
import {
  getPackageJSON,
  getPackageJSONDependencies,
  packageJSONHasCatalog,
} from "./packageJSON.js";
import { writeFile } from "./readWrite.js";
import { updatePackageJSONDependencies } from "./update.js";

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
 * @throws If one or more monorepo dependencies are unused or if a child dependency is non-exact.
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
  const childPackageMap = await getMonorepoChildPackageMap(
    monorepoRoot,
    monorepoPackageNames,
  );

  // Third, validate that all of the root monorepo dependencies are being used.
  const unusedMonorepoDependencies = getUnusedMonorepoDependencies(
    monorepoDependencies,
    childPackageMap,
  );
  if (unusedMonorepoDependencies.length > 0) {
    for (const depName of unusedMonorepoDependencies) {
      console.error(`Monorepo dependency is unused: ${depName}`);
    }

    throw new Error("One or more monorepo dependencies are unused.");
  }

  // Fourth, validate the child "package.json" files.
  const pendingUpdatesMap = getMonorepoChildPendingUpdates(
    monorepoDependencies,
    childPackageMap,
  );

  if (dryRun) {
    for (const [packageName, pendingUpdates] of pendingUpdatesMap) {
      for (const { depName, oldVersion, newVersion } of pendingUpdates) {
        console.log(
          `A dependency is out of date in "${packageName}": ${depName} - ${oldVersion} --> ${newVersion}`,
        );
      }
    }
  } else {
    await writeMonorepoChildPendingUpdates(childPackageMap, pendingUpdatesMap);
  }

  return pendingUpdatesMap.size === 0;
}

/** The keys of the returned map are the "name" fields of the child "package.json" files. */
async function getMonorepoChildPackageMap(
  monorepoRoot: string,
  monorepoDirectoryNames: readonly string[],
): Promise<ReadonlyMap<string, MonorepoChildPackage>> {
  const childPackageEntries = await filterMapAsync(
    monorepoDirectoryNames,
    async (
      directoryName,
    ): Promise<readonly [string, MonorepoChildPackage] | undefined> => {
      const packageJSONPath = path.join(
        monorepoRoot,
        "packages",
        directoryName,
        "package.json",
      );
      const packageJSONExists = await isFile(packageJSONPath);
      if (!packageJSONExists) {
        return undefined;
      }

      const packageJSON = await getPackageJSON(packageJSONPath);
      const { name } = packageJSON;
      assertStringNotEmpty(
        name,
        `Failed to find the "name" field in: ${packageJSONPath}`,
      );

      return [
        name,
        {
          packageJSONPath,
          packageJSON,
        },
      ];
    },
  );

  return new Map(childPackageEntries);
}

async function writeMonorepoChildPendingUpdates(
  childPackageMap: ReadonlyMap<string, MonorepoChildPackage>,
  pendingUpdatesMap: ReadonlyMap<string, readonly PendingUpdate[]>,
) {
  const entries = pendingUpdatesMap.entries().toArray();
  await mapAsync(entries, async ([packageName, pendingUpdates]) => {
    const childPackage = childPackageMap.get(packageName);
    assertDefined(
      childPackage,
      `Failed to find the "package.json" file for: ${packageName}`,
    );

    const packageJSON = applyPendingUpdates(
      packageName,
      childPackage.packageJSON,
      pendingUpdates,
    );

    for (const { depName, oldVersion, newVersion } of pendingUpdates) {
      console.log(
        `Updated "${packageName}": ${depName} - ${oldVersion} --> ${newVersion}`,
      );
    }

    const packageJSONString = `${JSON.stringify(packageJSON, undefined, 2)}\n`; // Prettify it.
    await writeFile(childPackage.packageJSONPath, packageJSONString);
  });
}
