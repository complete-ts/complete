/**
 * Helper functions for building a package with [`unbuild`](https://github.com/unjs/unbuild).
 *
 * @module
 */

import { mapAsync, trimSuffix } from "complete-common";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { $ } from "./execa.js";
import {
  copyFileOrDirectory,
  deleteFileOrDirectory,
  getFilePathsInDirectory,
  isFile,
  moveFileOrDirectory,
} from "./file.js";
import { replaceTextInFile } from "./readWrite.js";

const TYPESCRIPT_FILE_EXTENSIONS = ["ts", "mts", "cts"] as const;
const JAVASCRIPT_FILE_NAMES = ["index.cjs", "index.mjs"] as const;

/**
 * Helper function to build a package with `unbuild`, which outputs both ESM and CJS. Afterward,
 * declaration files and declaration maps for both module systems are generated with `tsc`.
 *
 * The `unbuild` and `typescript` packages must be installed in the project.
 *
 * @param packageRoot The path to the root of the package, which contains the "package.json" file.
 */
export async function buildWithUnbuild(packageRoot: string): Promise<void> {
  const $$ = $({ cwd: packageRoot });

  // Running `unbuild` creates "index.cjs", "index.d.cts", "index.d.mts", "index.d.ts", and
  // "index.mjs".
  await $$`unbuild`;

  await fixBuggedReadonlyConstructors(packageRoot);
  await buildDeclarations(packageRoot);
  await copyDeclarations(packageRoot);
}

/**
 * `unbuild` does not generate declaration maps, so we must use `tsc` to generate that. However,
 * first we move the unbuild output to a temporary directory so that it does not get overwritten.
 * (It is not possible to configure `unbuild` to disable declarations, since reading the
 * configuration file is bugged.)
 */
async function buildDeclarations(packageRoot: string) {
  const projectName = path.basename(packageRoot);
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `${projectName}-`));

  try {
    await buildDeclarationsInTemporaryDirectory(packageRoot, tmpDir);
  } finally {
    await deleteFileOrDirectory(tmpDir);
  }
}

async function buildDeclarationsInTemporaryDirectory(
  packageRoot: string,
  tmpDir: string,
) {
  const projectName = path.basename(packageRoot);
  const outDir = path.join(packageRoot, "dist");

  await mapAsync(JAVASCRIPT_FILE_NAMES, async (fileName) => {
    const srcPath = path.join(outDir, fileName);
    const dstPath = path.join(tmpDir, fileName);
    await moveFileOrDirectory(srcPath, dstPath);
  });

  await deleteFileOrDirectory(outDir);
  const $$ = $({ cwd: packageRoot });
  await $$`tsc --emitDeclarationOnly`;

  // The declarations might be in a "packages" directory due to the "rootDir" setting. If so, we
  // must move them back to the root of the output directory.
  const indexFilePath = path.join(outDir, "index.d.ts");
  const indexFileExists = await isFile(indexFilePath);
  if (!indexFileExists) {
    const nestedSrcDir = path.join(outDir, "packages", projectName, "src");
    const tempDeclarationsPath = path.join(tmpDir, "declarations");
    await moveFileOrDirectory(nestedSrcDir, tempDeclarationsPath);
    await deleteFileOrDirectory(outDir);
    await moveFileOrDirectory(tempDeclarationsPath, outDir);

    // We must also fix the paths inside of the declaration maps.
    const filePaths = await getFilePathsInDirectory(outDir, "files", true);
    const mapFilePaths = filePaths.filter((filePath) =>
      filePath.endsWith(".d.ts.map"),
    );
    await mapAsync(mapFilePaths, async (mapFilePath) => {
      await replaceTextInFile(mapFilePath, "../../../../src/", "../src/");
    });
  }

  await mapAsync(JAVASCRIPT_FILE_NAMES, async (fileName) => {
    const srcPath = path.join(tmpDir, fileName);
    const dstPath = path.join(outDir, fileName);
    await moveFileOrDirectory(srcPath, dstPath);
  });
}

/** By default, TypeScript creates ".d.ts" files, but we need both ".d.cts" and ".d.mts" files. */
async function copyDeclarations(packageRoot: string) {
  const outDir = path.join(packageRoot, "dist");
  const filePaths = await getFilePathsInDirectory(outDir, "files", true);
  const declarationFilePaths = filePaths.filter((filePath) =>
    filePath.endsWith(".d.ts"),
  );

  await mapAsync(declarationFilePaths, async (filePath) => {
    const extensions = [".d.cts", ".d.mts"];
    await mapAsync(extensions, async (newExtension) => {
      const newPath = trimSuffix(filePath, ".d.ts") + newExtension;
      await copyFileOrDirectory(filePath, newPath);
    });
  });

  // We do not need to create "index.d.cts.map" or "index.d.mts.map" files, because all of the
  // copied declaration files point to "index.d.ts.map".
}

/**
 * For some reason `unbuild` (and `tsup`) will append a "$1" to the `ReadonlyMap` and `ReadonlySet`
 * constructors in the "complete-common" library. Thus, we must manually fix this.
 */
async function fixBuggedReadonlyConstructors(packageRoot: string) {
  await removeBuggedTypeSuffix(packageRoot, "Map");
  await removeBuggedTypeSuffix(packageRoot, "Set");
}

async function removeBuggedTypeSuffix(packageRoot: string, typeName: string) {
  const searchValue = `Readonly${typeName}$1`;
  const replaceValue = `Readonly${typeName}`;

  await mapAsync(TYPESCRIPT_FILE_EXTENSIONS, async (extension) => {
    const filePath = path.join(packageRoot, "dist", `index.d.${extension}`);
    await replaceTextInFile(filePath, searchValue, replaceValue);
  });
}
