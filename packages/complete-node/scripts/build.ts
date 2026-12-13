import { unbuild } from "../../complete-common/scripts/unbuild.js"; // eslint-disable-line import-x/no-relative-packages
import { buildScript } from "../src/index.js";

await buildScript(import.meta.dirname, async (packageRoot) => {
  await unbuild(packageRoot);
});
