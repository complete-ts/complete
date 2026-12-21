/**
 * Helper functions for publishing packages to npm.
 *
 * @module
 */

import type { PackageManager } from "../enums/PackageManager.js";
import { $ } from "./execa.js";
import { getPackageJSONScripts } from "./packageJSON.js";
import {
  getPackageManagerPublishCommand,
  getPackageManagerRunArgs,
} from "./packageManager.js";

/**
 * Helper function to publish the package in the given directory to npm.
 *
 * @param packageRoot The directory that contains the "package.json" file.
 * @param packageManager The package manager to publish with.
 * @param npmTag Optional. The npm distribution tag to publish under. Default is "latest".
 * @throws If publishing fails.
 */
export async function publishPackage(
  packageRoot: string,
  packageManager: PackageManager,
  npmTag = "latest",
): Promise<void> {
  const command = getPackageManagerPublishCommand(packageManager);

  // - The "--access=public" flag is only technically needed for the first publish (unless the
  //   package is a scoped package), but it is saved here for posterity.
  // - The "--ignore-scripts" flag is needed since the "npm publish" command will run the "publish"
  //   script in the "package.json" file, causing an infinite loop.
  await $({
    cwd: packageRoot,
  })`${command} publish --access=public --ignore-scripts --tag=${npmTag}`;
}

/**
 * Helper function to run the given scripts from a "package.json" file one after the other. Scripts
 * that are not defined in the "package.json" file are skipped.
 *
 * The scripts are run in sequence because running them at the same time can cause tools like ESLint
 * to fail with strange errors.
 *
 * @param packageRoot The directory that contains the "package.json" file.
 * @param packageManager The package manager to run the scripts with.
 * @param scriptNames The names of the scripts to run, in order.
 * @throws If one of the scripts fails.
 */
export async function runPackageScripts(
  packageRoot: string,
  packageManager: PackageManager,
  scriptNames: readonly string[],
): Promise<void> {
  const scripts = await getPackageJSONScripts(packageRoot);
  if (scripts === undefined) {
    return;
  }

  const $$ = $({ cwd: packageRoot });
  for (const scriptName of scriptNames) {
    if (typeof scripts[scriptName] !== "string") {
      continue;
    }

    console.log(`Running: ${scriptName}`);
    const runArgs = getPackageManagerRunArgs(packageManager, scriptName);
    // eslint-disable-next-line no-await-in-loop
    await $$`${runArgs}`;
  }
}
