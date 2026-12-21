/**
 * Helper functions for JavaScript/TypeScript package managers.
 *
 * @module
 */

import { getEnumValues, mapAsync } from "complete-common";
import path from "node:path";
import { PackageManager } from "../enums/PackageManager.js";
import { isFile } from "./file.js";

const PACKAGE_MANAGER_VALUES = getEnumValues(PackageManager);

const PACKAGE_MANAGER_TO_LOCK_FILE_NAME = {
  [PackageManager.npm]: "package-lock.json",
  [PackageManager.yarn]: "yarn.lock",
  [PackageManager.pnpm]: "pnpm-lock.yaml",
  [PackageManager.bun]: "bun.lock",
} as const satisfies Record<PackageManager, string>;

const PACKAGE_MANAGER_LOCK_FILE_NAMES: readonly string[] = Object.values(
  PACKAGE_MANAGER_TO_LOCK_FILE_NAME,
);

const PACKAGE_MANAGER_ADD_COMMANDS = {
  [PackageManager.npm]: (dependency: string) =>
    `npm install ${dependency} --save`,
  [PackageManager.yarn]: (dependency: string) => `yarn add ${dependency}`,
  [PackageManager.pnpm]: (dependency: string) => `pnpm add ${dependency}`,
  [PackageManager.bun]: (dependency: string) => `bun add ${dependency}`,
} as const satisfies Record<PackageManager, (dependency: string) => string>;

const PACKAGE_MANAGER_ADD_DEV_COMMANDS = {
  [PackageManager.npm]: (dependency: string) =>
    `npm install ${dependency} --save-dev`,
  [PackageManager.yarn]: (dependency: string) => `yarn add ${dependency} --dev`,
  [PackageManager.pnpm]: (dependency: string) =>
    `pnpm add ${dependency} --save-dev`,
  [PackageManager.bun]: (dependency: string) => `bun add ${dependency} --dev`,
} as const satisfies Record<PackageManager, (dependency: string) => string>;

const PACKAGE_MANAGER_EXEC_COMMANDS = {
  [PackageManager.npm]: "npx",
  [PackageManager.yarn]: "npx",
  [PackageManager.pnpm]: "pnpm exec",
  [PackageManager.bun]: "bunx",
} as const satisfies Record<PackageManager, string>;

const PACKAGE_MANAGER_INSTALL_CI_COMMANDS = {
  [PackageManager.npm]: "npm ci",
  [PackageManager.yarn]: "yarn install --immutable",
  [PackageManager.pnpm]: "pnpm install --frozen-lockfile",
  [PackageManager.bun]: "bun ci",
} as const satisfies Record<PackageManager, string>;

/**
 * Helper function to get the add command for a package manager. For example, the command for npm
 * is: `npm install foo --save`
 */
export function getPackageManagerAddCommand(
  packageManager: PackageManager,
  dependency: string,
): string {
  return PACKAGE_MANAGER_ADD_COMMANDS[packageManager](dependency);
}

/**
 * Helper function to get the add development command for a package manager. For example, the
 * command for npm is: `npm install foo --save-dev`
 */
export function getPackageManagerAddDevCommand(
  packageManager: PackageManager,
  dependency: string,
): string {
  return PACKAGE_MANAGER_ADD_DEV_COMMANDS[packageManager](dependency);
}

/**
 * Helper function to get the exec command for a package manager. For example, the command for npm
 * is: `npx`
 */
export function getPackageManagerExecCommand(
  packageManager: PackageManager,
): string {
  return PACKAGE_MANAGER_EXEC_COMMANDS[packageManager];
}

/**
 * Helper function to look at the lock files in a given directory in order to infer the package
 * manager being used for the project.
 *
 * @throws If two or more lock files were found.
 */
export async function getPackageManagerForProject(
  packageRoot: string,
): Promise<PackageManager | undefined> {
  const packageManagers = await getPackageManagersForProject(packageRoot);

  switch (packageManagers.length) {
    case 0:
    case 1: {
      const [packageManager] = packageManagers;
      return packageManager;
    }

    default: {
      throw new Error(
        `${packageManagers.length} different package manager lock files exist at "${packageRoot}". You should delete the ones that you are not using so that this program can correctly detect your package manager.`,
      );
    }
  }
}

/**
 * Helper function to look at the lock files in a given directory in order to infer the package
 * manager being used for the project. If no lock files are found, the default package manager is
 * returned.
 *
 * @param packageRoot The directory to look for lock files in.
 * @param defaultPackageManager Optional. The package manager to return if no lock files are found.
 *                              Default is npm.
 * @throws If two or more lock files were found.
 */
export async function getPackageManagerForProjectOrDefault(
  packageRoot: string,
  defaultPackageManager = PackageManager.npm,
): Promise<PackageManager> {
  const packageManager = await getPackageManagerForProject(packageRoot);
  return packageManager ?? defaultPackageManager;
}

/**
 * Helper function to get the install command for a package manager as an array of arguments,
 * suitable for passing to a function that spawns a process. For example, the arguments for npm are:
 * `["npm", "install"]`
 */
export function getPackageManagerInstallArgs(
  packageManager: PackageManager,
): readonly string[] {
  return [packageManager, "install"];
}

/**
 * Helper function to get the continuous integration install command for a package manager. For
 * example, the command for npm is: `npm ci`
 */
export function getPackageManagerInstallCICommand(
  packageManager: PackageManager,
): string {
  return PACKAGE_MANAGER_INSTALL_CI_COMMANDS[packageManager];
}

/**
 * Helper function to get the install command for a package manager. For example, the command for
 * npm is: `npm install`
 */
export function getPackageManagerInstallCommand(
  packageManager: PackageManager,
): string {
  return getPackageManagerInstallArgs(packageManager).join(" ");
}

/**
 * Helper function to get the corresponding lock file name for a package manager. For example, the
 * package lock file for npm is "package-lock.json".
 */
export function getPackageManagerLockFileName(
  packageManager: PackageManager,
): string {
  return PACKAGE_MANAGER_TO_LOCK_FILE_NAME[packageManager];
}

/** Helper function to get an array containing every package manager lock file name. */
export function getPackageManagerLockFileNames(): readonly string[] {
  return PACKAGE_MANAGER_LOCK_FILE_NAMES;
}

/**
 * Helper function to get the program used to publish a package for a package manager. Bun has its
 * own publish command, but every other package manager uses npm. For example, the command for pnpm
 * is: `npm`
 */
export function getPackageManagerPublishCommand(
  packageManager: PackageManager,
): string {
  return packageManager === PackageManager.bun ? "bun" : "npm";
}

/**
 * Helper function to get the command to run a "package.json" script for a package manager as an
 * array of arguments, suitable for passing to a function that spawns a process. For example, the
 * arguments for npm and a script named "build" are: `["npm", "run", "build"]`
 */
export function getPackageManagerRunArgs(
  packageManager: PackageManager,
  scriptName: string,
): readonly string[] {
  return [packageManager, "run", scriptName];
}

/**
 * Helper function to look at the lock files in a given directory in order to detect the package
 * manager being used for the project.
 *
 * Since 2 or more different kinds of lock files can exist, this will return an array containing all
 * of the package managers found. If no lock files were found, this will return an empty array.
 */
export async function getPackageManagersForProject(
  packageDir: string,
): Promise<readonly PackageManager[]> {
  const fileChecks = await mapAsync(
    PACKAGE_MANAGER_VALUES,
    async (packageManager) => {
      const lockFileName = PACKAGE_MANAGER_TO_LOCK_FILE_NAME[packageManager];
      const lockFilePath = path.join(packageDir, lockFileName);
      const lockFileExists = await isFile(lockFilePath);

      return {
        lockFileExists,
        packageManager,
      };
    },
  );

  return fileChecks
    .filter((check) => check.lockFileExists)
    .map((check) => check.packageManager);
}
