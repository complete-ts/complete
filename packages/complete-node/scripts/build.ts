import {
  $,
  buildScript,
  fixMonorepoPackageDistDirectory,
} from "../src/index.js";

await buildScript(import.meta.dirname, async (packageRoot) => {
  await $`tsc`;
  await fixMonorepoPackageDistDirectory(packageRoot);
});
