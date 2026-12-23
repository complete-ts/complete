/**
 * Helper functions for working with [monorepos](https://monorepo.tools/).
 *
 * @module
 */

import { filterAsync, mapAsync } from "complete-common";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getPackageRoot } from "../internal.js";
import { getMonorepoPackages } from "../monorepoPackages.js";
import { $ } from "./execa.js";
import {
  assertDirectory,
  copyFileOrDirectory,
  deleteFileOrDirectory,
  getFilePathsInDirectory,
  isFile,
  moveFileOrDirectory,
} from "./file.js";
import {
  getPackageJSONFieldMandatory,
  packageJSONHasScript,
} from "./packageJSON.js";
import { readFile, writeFile } from "./readWrite.js";
import type { LintCommand, ScriptCallback } from "./scriptHelpers.js";
import { buildScript, lintCommands } from "./scriptHelpers.js";

/**
 * Helper function to copy a package's build output to the "node_modules" directory at the root of
 * the monorepo. This obviates the need for the monorepo to consume the actual npm package. (This is
 * useful for ESLint plugins inside of a monorepo, for example.)
 *
 * This function assumes that the monorepo root is two directories above the provided package root.
 *
 * @throws If copying fails.
 */
export async function copyToMonorepoNodeModules(
  packageRoot: string,
): Promise<void> {
  const monorepoRoot = path.resolve(packageRoot, "..", "..");
  const packageName = await getPackageJSONFieldMandatory(packageRoot, "name");
  const monorepoNodeModulesPath = path.join(monorepoRoot, "node_modules");

  await assertDirectory(
    monorepoNodeModulesPath,
    `Failed to find the monorepo "node_modules" directory at: ${monorepoNodeModulesPath}`,
  );

  const destinationPath = path.join(monorepoNodeModulesPath, packageName);
  await deleteFileOrDirectory(destinationPath);
  await copyFileOrDirectory(packageRoot, destinationPath);
}

/**
 * In a monorepo without project references, `tsc` will compile parent projects and include it in
 * the build output, creating "dist/packages/foo/src/main.js". Since build output for a single
 * package should not be include other monorepo dependencies inside of it, all of the output needs
 * to be deleted except for the actual package output.
 *
 * This function assumes an "outDir" of "dist".
 */
export async function fixMonorepoPackageDistDirectory(
  packageRoot: string,
): Promise<void> {
  const projectName = path.basename(packageRoot);
  const outDir = path.join(packageRoot, "dist");
  const realOutDir = path.join(outDir, "packages", projectName);
  const tempDirectory = await fs.mkdtemp(
    path.join(os.tmpdir(), `${projectName}-`),
  );
  const tempPath = path.join(tempDirectory, projectName);
  try {
    await moveFileOrDirectory(realOutDir, tempPath);
    await deleteFileOrDirectory(outDir);
    await moveFileOrDirectory(tempPath, outDir);
  } finally {
    await deleteFileOrDirectory(tempDirectory);
  }

  /**
   * After moving the source map and declaration map files to a different directory, the relative
   * path to the "src" directory will be broken.
   *
   * For example:
   *
   * ```json
   * {"version":3,"file":"index.d.ts","sourceRoot":"","sources":["../../../src/index.ts"]
   * ```
   *
   * Needs to be rewritten to:
   *
   * ```json
   * {"version":3,"file":"index.d.ts","sourceRoot":"","sources":["../src/index.ts"]
   * ```
   */
  const filePaths = await getFilePathsInDirectory(outDir, {
    filter: "files",
    recursive: true,
  });
  const filePathsWithExtension = filePaths.filter((filePath) =>
    filePath.endsWith(".map"),
  );
  await mapAsync(filePathsWithExtension, async (filePath) => {
    const fileContents = await readFile(filePath);
    const newFileContents = fileContents.replaceAll("../../src/", "src/");
    await writeFile(filePath, newFileContents);
  });
}

/**
 * Helper function to asynchronously get the package names in a monorepo by looking at all of the
 * subdirectories in the "packages" directory that contain a "package.json" file.
 *
 * @param monorepoRoot The full path to the root of the monorepo.
 * @param scriptName Optional. If specified, the package names will be filtered to only include
 *                   those that include scripts with the given name.
 * @throws If the monorepo packages directory cannot be found.
 */
export async function getMonorepoPackageNames(
  monorepoRoot: string,
  scriptName?: string,
): Promise<readonly string[]> {
  const monorepoPackages = await getMonorepoPackages(monorepoRoot);

  if (scriptName === undefined || scriptName === "") {
    return monorepoPackages.map(({ directoryName }) => directoryName);
  }

  const packagesWithScript = await filterAsync(
    monorepoPackages,
    async ({ packageJSON }) =>
      await packageJSONHasScript(packageJSON, scriptName),
  );
  return packagesWithScript.map(({ directoryName }) => directoryName);
}

/**
 * Helper function to build a package of a monorepo: run `tsc`, then remove the other monorepo
 * packages from the build output with the `fixMonorepoPackageDistDirectory` function.
 *
 * This assumes an "outDir" of "dist".
 *
 * @param importMetaDirname The value of `import.meta.dirname` (so that this function can find the
 *                          package root).
 * @param afterBuild Optional. Extra build steps to run after the TypeScript output is ready.
 */
export async function monorepoBuildScript(
  importMetaDirname: string,
  afterBuild?: ScriptCallback,
): Promise<void> {
  await buildScript(importMetaDirname, async (packageRoot) => {
    await $({ cwd: packageRoot })`tsc`;
    await fixMonorepoPackageDistDirectory(packageRoot);
    await afterBuild?.(packageRoot);
  });
}

/**
 * Helper function to lint a package of a monorepo with the `lintCommands` helper function. It
 * type-checks the package, along with the "scripts" and "tests" directories if they have a
 * "tsconfig.json" file, and then runs ESLint.
 *
 * (Prettier, Knip, and CSpell are not included, since they are run once for the entire monorepo.)
 *
 * @param importMetaDirname The value of `import.meta.dirname` (so that this function can find the
 *                          package root).
 * @param extraCommands Optional. Additional commands or functions to run at the same time.
 * @param quiet Optional. If true, will not print the time taken. Defaults to false.
 * @param typeChecker Optional. The tool to type-check with. Use "bun" to run `bun check`, which is
 *                    faster than `tsc` but requires a version of Bun that has a type checker.
 *                    Defaults to "tsc".
 */
export async function monorepoLintCommands(
  importMetaDirname: string,
  extraCommands: readonly LintCommand[] = [],
  quiet = false,
  typeChecker: "tsc" | "bun" = "tsc",
): Promise<void> {
  const packageRoot = await getPackageRoot(importMetaDirname);
  const typeCheckCommand =
    typeChecker === "bun" ? "bun check --no-script" : "tsc --noEmit";
  const subprojectCommands = await filterAsync(
    ["scripts", "tests"],
    async (directoryName) =>
      await isFile(path.join(packageRoot, directoryName, "tsconfig.json")),
  );

  await lintCommands(
    importMetaDirname,
    [
      typeCheckCommand,
      ...subprojectCommands.map(
        (directoryName) =>
          `${typeCheckCommand} --project ./${directoryName}/tsconfig.json`,
      ),
      "eslint",
      ...extraCommands,
    ],
    quiet,
  );
}
