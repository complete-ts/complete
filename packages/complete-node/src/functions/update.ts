/**
 * Helper functions for updating dependencies in a TypeScript project.
 *
 * @module
 */

import type { ReadonlyRecord } from "complete-common";
import {
  assertObject,
  isArrayString,
  isObject,
  mapAsync,
} from "complete-common";
import fs from "node:fs/promises";
import path from "node:path";
import { PackageManager } from "../enums/PackageManager.js";
import { DEPENDENCY_TYPES_TO_CHECK } from "../internal.js";
import { $ } from "./execa.js";
import { getFilePath, isFile } from "./file.js";
import { getJSONC } from "./jsonc.js";
import { getPackageJSON } from "./packageJSON.js";
import {
  getPackageManagerForProjectOrDefault,
  getPackageManagerInstallArgs,
} from "./packageManager.js";
import { readFile } from "./readWrite.js";

const COOLDOWN_DURATION = "7d";

/** The options for the `updatePackageJSONDependencies` function. */
export interface UpdatePackageJSONDependenciesOptions {
  /** Whether to install the new dependencies afterward, if any. Default is true. */
  readonly installAfterUpdate?: boolean;

  /** Whether to suppress console output. Default is false. */
  readonly quiet?: boolean;

  /** Package names that should be updated without applying the dependency cooldown. */
  readonly packagesWithoutCooldown?: readonly string[];

  /** The package manager to install with when the project has no lock file. Default is npm. */
  readonly defaultPackageManager?: PackageManager;
}

/**
 * Helper function to run `npm-check-updates` to update the dependencies in the "package.json" file.
 * If there are any updates, the package manager used in the project will be automatically invoked.
 *
 * If specific versions need to be kept back, they should be placed in a "package-metadata.json"
 * next to the respective "package.json" file like this:
 *
 * ```json
 * {
 *   "dependencies": {
 *     "react": {
 *       "lock-version": true,
 *       "lock-reason": "Docusaurus does not support the latest version of React."
 *     }
 *   }
 * }
 * ```
 *
 * @param filePathOrDirPath Either the path to a "package.json" file or the path to a directory
 *                          which contains a "package.json" file. If undefined is passed, the
 *                          current working directory will be used.
 * @param options Optional. See `UpdatePackageJSONDependenciesOptions`.
 * @returns Whether the "package.json" file (or the "package.json" file of any workspace) was
 *          updated.
 */
export async function updatePackageJSONDependencies(
  filePathOrDirPath: string | undefined,
  options: UpdatePackageJSONDependenciesOptions = {},
): Promise<boolean> {
  const {
    installAfterUpdate = true,
    quiet = false,
    packagesWithoutCooldown = [],
    defaultPackageManager = PackageManager.npm,
  } = options;
  const packageJSONPath = await getFilePath("package.json", filePathOrDirPath);
  const packageRoot = path.dirname(packageJSONPath);
  const packagesToIgnore = await getPackagesToIgnore(packageRoot, quiet);
  const packageJSON = await getPackageJSON(packageJSONPath);
  const workspacePatterns = getWorkspacePatterns(packageJSON);
  const hasWorkspaces = workspacePatterns.length > 0;

  const packageJSONPaths = await getPackageJSONPaths(
    packageRoot,
    workspacePatterns,
  );
  const oldPackageJSONStrings = await readFiles(packageJSONPaths);

  await (quiet
    ? runNPMCheckUpdatesQuiet(
        packageJSONPath,
        packagesToIgnore,
        packagesWithoutCooldown,
        hasWorkspaces,
      )
    : runNPMCheckUpdates(
        packagesToIgnore,
        packagesWithoutCooldown,
        hasWorkspaces,
        packageRoot,
      ));

  const newPackageJSONStrings = await readFiles(packageJSONPaths);
  const packageJSONChanged = oldPackageJSONStrings.some(
    (oldPackageJSONString, i) =>
      oldPackageJSONString !== newPackageJSONStrings[i],
  );

  if (packageJSONChanged && installAfterUpdate) {
    const $$ = $({
      cwd: packageRoot,
      stdout: quiet ? "pipe" : "inherit",
      stderr: quiet ? "pipe" : "inherit",
    });
    const packageManager = await getPackageManagerForProjectOrDefault(
      packageRoot,
      defaultPackageManager,
    );
    const installArgs = getPackageManagerInstallArgs(packageManager);
    await $$`${installArgs}`;
  }

  return packageJSONChanged;
}

function getNCUArgs(
  cooldown: string,
  packagesToReject: readonly string[],
  hasWorkspaces: boolean,
): readonly string[] {
  const args = ["--upgrade", "--cooldown", cooldown];

  if (packagesToReject.length > 0) {
    args.push("--reject", packagesToReject.join(","));
  }

  if (hasWorkspaces) {
    args.push("--workspaces");
  }

  return args;
}

/**
 * Helper function to get the path to the root "package.json" file and the paths to the
 * "package.json" files of every workspace, since `npm-check-updates` can modify any of them.
 */
async function getPackageJSONPaths(
  packageRoot: string,
  workspacePatterns: readonly string[],
): Promise<readonly string[]> {
  const rootPackageJSONPath = path.join(packageRoot, "package.json");
  if (workspacePatterns.length === 0) {
    return [rootPackageJSONPath];
  }

  const includePatterns = workspacePatterns
    .filter((pattern) => !pattern.startsWith("!"))
    .map((pattern) => path.posix.join(pattern, "package.json"));
  const excludePatterns = workspacePatterns
    .filter((pattern) => pattern.startsWith("!"))
    .map((pattern) => path.posix.join(pattern.slice(1), "package.json"));

  const packageJSONPaths = [rootPackageJSONPath];
  const globOptions = {
    cwd: packageRoot,
    exclude: ["**/node_modules/**", ...excludePatterns],
  };
  for await (const filePath of fs.glob(includePatterns, globOptions)) {
    packageJSONPaths.push(path.join(packageRoot, filePath));
  }

  return packageJSONPaths;
}

/**
 * Determine if we should skip the dependencies that are specified in the "package-metadata.json"
 * file.
 */
async function getPackagesToIgnore(
  packageRoot: string,
  quiet: boolean,
): Promise<readonly string[]> {
  const metadataPath = path.join(packageRoot, "package-metadata.json");
  const metadataExists = await isFile(metadataPath);
  if (!metadataExists) {
    return [];
  }

  if (!quiet) {
    console.log(
      'A "package-metadata.json" was found; looking for dependencies to ignore.',
    );
  }
  const metadata = await getJSONC(metadataPath);
  assertObject(metadata, `The "${metadataPath}" file was not an object.`);

  const packagesToIgnore: string[] = [];

  for (const dependencyType of DEPENDENCY_TYPES_TO_CHECK) {
    const dependenciesObject = metadata[dependencyType];
    if (!isObject(dependenciesObject)) {
      continue;
    }

    for (const [dependencyName, dependencyObject] of Object.entries(
      dependenciesObject,
    )) {
      if (!isObject(dependencyObject)) {
        continue;
      }

      const lockVersion = dependencyObject["lock-version"];
      if (lockVersion !== true) {
        continue;
      }

      const lockReason = dependencyObject["lock-reason"];
      if (!quiet && typeof lockReason === "string") {
        console.log(
          `Skipping update of ${dependencyType} of "${dependencyName}" because: ${lockReason}`,
        );
      }

      packagesToIgnore.push(dependencyName);
    }
  }

  return packagesToIgnore;
}

/** @see https://docs.npmjs.com/cli/v11/configuring-npm/package-json#workspaces */
function getWorkspacePatterns(
  packageJSON: ReadonlyRecord<string, unknown>,
): readonly string[] {
  const { workspaces } = packageJSON;

  if (isArrayString(workspaces)) {
    return workspaces;
  }

  if (isObject(workspaces) && isArrayString(workspaces["packages"])) {
    return workspaces["packages"];
  }

  return [];
}

async function readFiles(
  filePaths: readonly string[],
): Promise<readonly string[]> {
  return await mapAsync(
    filePaths,
    async (filePath) => await readFile(filePath),
  );
}

/**
 * It is impossible to invoke `npm-check-updates` programmatically and get the useful CLI output:
 * https://github.com/raineorshine/npm-check-updates/issues/1499
 *
 * Thus, we have to invoke it using a shell.
 */
async function runNPMCheckUpdates(
  packagesToIgnore: readonly string[],
  packagesWithoutCooldown: readonly string[],
  hasWorkspaces: boolean,
  packageRoot: string,
) {
  const $$ = $({ cwd: packageRoot });

  // - We invoke the "ncu" bin alias instead of the equivalently-functional "npm-check-updates" bin.
  //   On Windows, Bun generates manifest-less ".exe" bin shims; since "npm-check-updates.exe"
  //   contains the substring "update", Windows' Installer Detection heuristic auto-elevates it,
  //   causing a UAC prompt and an "EACCES" spawn failure for non-elevated processes. The "ncu" bin
  //   name contains none of the trigger keywords, so it spawns normally.
  // - "--upgrade" is necessary because `npm-check-updates` will be a no-op by default (i.e., it
  //   only displays what is upgradeable).
  const args = getNCUArgs(
    COOLDOWN_DURATION,
    [...packagesToIgnore, ...packagesWithoutCooldown],
    hasWorkspaces,
  );
  await $$`ncu ${args}`;

  if (packagesWithoutCooldown.length === 0) {
    return;
  }

  const noCooldownArgs = getNCUArgs("0", packagesToIgnore, hasWorkspaces);
  await $$`ncu ${noCooldownArgs} --filter ${packagesWithoutCooldown.join(",")}`;
}

/**
 * Unlike the `runNPMCheckUpdates` function, we can safely run it through TypeScript when no CLI
 * output is required.
 */
async function runNPMCheckUpdatesQuiet(
  packageJSONPath: string,
  packagesToIgnore: readonly string[],
  packagesWithoutCooldown: readonly string[],
  hasWorkspaces: boolean,
) {
  // We need to perform a dynamic import for "npm-check-updates" since the module has side effects:
  // https://github.com/raineorshine/npm-check-updates/issues/1524
  const npmCheckUpdates = await import("npm-check-updates");
  await npmCheckUpdates.run({
    // Mitigate supply chain attacks while allowing explicitly trusted packages to update
    // immediately.
    cooldown: (packageName) =>
      packagesWithoutCooldown.includes(packageName) ? 0 : COOLDOWN_DURATION,
    packageFile: packageJSONPath,
    reject: packagesToIgnore,
    upgrade: true,
    workspaces: hasWorkspaces,
  });
}
