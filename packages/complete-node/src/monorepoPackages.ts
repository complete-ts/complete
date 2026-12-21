import { filterMapAsync } from "complete-common";
import path from "node:path";
import {
  assertDirectory,
  getFileNamesInDirectory,
  isFile,
} from "./functions/file.js";
import { getPackageJSON } from "./functions/packageJSON.js";
import type { MonorepoChildPackage } from "./monorepoChildUpdates.js";

export interface MonorepoPackage extends MonorepoChildPackage {
  readonly directoryName: string;
}

/**
 * Gets every subdirectory of the "packages" directory of a monorepo that contains a "package.json"
 * file.
 */
export async function getMonorepoPackages(
  monorepoRoot: string,
): Promise<readonly MonorepoPackage[]> {
  const packagesPath = path.join(monorepoRoot, "packages");
  await assertDirectory(
    packagesPath,
    `Failed to find the monorepo packages directory at: ${packagesPath}`,
  );

  const directoryNames = await getFileNamesInDirectory(packagesPath, {
    filter: "directories",
  });

  return await filterMapAsync(directoryNames, async (directoryName) => {
    const packageJSONPath = path.join(
      packagesPath,
      directoryName,
      "package.json",
    );
    const packageJSONExists = await isFile(packageJSONPath);
    if (!packageJSONExists) {
      return undefined;
    }

    const packageJSON = await getPackageJSON(packageJSONPath);
    return {
      directoryName,
      packageJSON,
      packageJSONPath,
    };
  });
}
