import { buildScript, buildWithUnbuild } from "complete-node";

await buildScript(import.meta.dirname, async (packageRoot) => {
  await buildWithUnbuild(packageRoot);
});
