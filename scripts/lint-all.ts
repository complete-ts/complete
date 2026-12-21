import type { LintCommand } from "complete-node";
import { $q, getMonorepoPackageNames, lintCommands } from "complete-node";
import path from "node:path";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

/**
 * The lint scripts of some packages run TypeDoc, which writes output into the "docs" package. Thus,
 * the "docs" package must be linted after all of the other packages are finished (or else the
 * "astro check" command can read partially written files).
 */
const DOCS_PACKAGE_NAME = "docs";

// This script runs the lint scripts for each individual package. It does not run the lint scripts
// for the monorepo itself. For that, use the "lint.ts" script.
const lintPackages = await getMonorepoPackageNames(REPO_ROOT, "lint");

const otherPackages = lintPackages.filter(
  (packageName) => packageName !== DOCS_PACKAGE_NAME,
);
await lintPackagesConcurrently(otherPackages);

if (lintPackages.includes(DOCS_PACKAGE_NAME)) {
  await lintPackagesConcurrently([DOCS_PACKAGE_NAME]);
}

console.log("Successfully linted all monorepo packages.");

async function lintPackagesConcurrently(packageNames: readonly string[]) {
  const lintPackageCommands: readonly LintCommand[] = packageNames.map(
    (packageName) => {
      const packagePath = path.join(REPO_ROOT, "packages", packageName);
      const $$ = $q({
        cwd: packagePath,
        all: true,
      });
      return [
        packageName,
        async () => {
          await $$`bun run lint`;
        },
      ];
    },
  );

  await lintCommands(import.meta.dirname, lintPackageCommands, true);
}
