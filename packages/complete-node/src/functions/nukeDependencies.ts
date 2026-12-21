import path from "node:path";
import { PackageManager } from "../enums/PackageManager.js";
import { getPackageManagerInstallArgs } from "../internal.js";
import { $ } from "./execa.js";
import { assertFile, deleteFileOrDirectory } from "./file.js";
import {
  getPackageManagerForProject,
  getPackageManagerLockFileName,
} from "./packageManager.js";

/**
 * Helper function to:
 *
 * - delete the "node_modules" directory
 * - delete the lock file of the detected package manager
 * - reinstall the dependencies using the detected package manager (defaulting to npm if there was
 *   no detected package manager)
 *
 * This will attempt to validate that the directory is correct by looking for a "package.json" file.
 * If not found, this function will throw an error.
 *
 * @param packageRoot The path to the directory that contains the "package.json" file and the
 *                    "node_modules" directory. If undefined is passed, the current working
 *                    directory will be used.
 * @throws If the "package.json" file cannot be found or if there is more than one package manager
 *         lock file.
 */
export async function nukeDependencies(packageRoot?: string): Promise<void> {
  packageRoot ??= process.cwd(); // eslint-disable-line no-param-reassign

  const packageJSONPath = path.join(packageRoot, "package.json");
  await assertFile(
    packageJSONPath,
    `Failed to find the "package.json" file at the package root: ${packageRoot}`,
  );

  const nodeModulesPath = path.join(packageRoot, "node_modules");
  console.log(`Removing: ${nodeModulesPath}`);
  await deleteFileOrDirectory(nodeModulesPath);
  console.log(`Removed: ${nodeModulesPath}`);

  const packageManager =
    (await getPackageManagerForProject(packageRoot)) ?? PackageManager.npm;
  const packageManagerLockFileName =
    getPackageManagerLockFileName(packageManager);
  const packageManagerLockFilePath = path.join(
    packageRoot,
    packageManagerLockFileName,
  );
  console.log(`Removing: ${packageManagerLockFilePath}`);
  await deleteFileOrDirectory(packageManagerLockFilePath);
  console.log(`Removed: ${packageManagerLockFilePath}`);

  const installArgs = getPackageManagerInstallArgs(packageManager);
  console.log(`Running: ${installArgs.join(" ")}`);
  await $`${installArgs}`;
}
