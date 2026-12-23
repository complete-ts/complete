import { assertObject } from "complete-common";
import { getPackageJSON, monorepoLintCommands } from "complete-node";
import path from "node:path";
import { LOCKED_DEPENDENCIES } from "../src/commands/init/lockedDependencies.js";

const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..", "..");

await monorepoLintCommands(
  import.meta.dirname,
  [["checkLockedDependencies", checkLockedDependencies]],
  false,
  "bun",
);

/**
 * The versions locked in new projects must match the versions that this monorepo uses, so that they
 * are updated together.
 */
async function checkLockedDependencies() {
  const { workspaces } = await getPackageJSON(REPO_ROOT);
  assertObject(workspaces, 'Failed to find the "workspaces" field.');
  const { catalog } = workspaces;
  assertObject(catalog, 'Failed to find the "workspaces.catalog" field.');

  for (const { name, version } of LOCKED_DEPENDENCIES) {
    const catalogVersion = catalog[name];
    if (catalogVersion !== version) {
      throw new Error(
        `The locked version of "${name}" is "${version}", but the monorepo catalog has: ${catalogVersion}`,
      );
    }
  }
}
