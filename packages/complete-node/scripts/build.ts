import { buildScript, buildWithUnbuild } from "../src/index.js";

await buildScript(import.meta.dirname, async (packageRoot) => {
  await buildWithUnbuild(packageRoot);
});
