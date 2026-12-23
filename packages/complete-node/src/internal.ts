import { packageDirectory } from "package-directory";
import { isBunRuntime } from "./functions/runtime.js";
import type { DependencyType } from "./types/DependencyType.js";

export const DEPENDENCY_TYPES_TO_CHECK = [
  "dependencies",
  "devDependencies",
] as const satisfies readonly DependencyType[];

/**
 * "--no-script" prevents Bun from running a "check" script from the "package.json" file instead.
 */
export const TYPE_CHECK_COMMAND = isBunRuntime()
  ? "bun check --no-script"
  : "tsc --noEmit";

export async function getPackageRoot(
  importMetaDirname: string,
): Promise<string> {
  const packageRoot = await packageDirectory({ cwd: importMetaDirname });
  if (packageRoot === undefined) {
    throw new Error(
      `Failed to find the package root from the directory of: ${importMetaDirname}`,
    );
  }

  return packageRoot;
}
