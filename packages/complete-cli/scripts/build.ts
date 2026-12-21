import { copyFileOrDirectory, monorepoBuildScript } from "complete-node";
import path from "node:path";

await monorepoBuildScript(import.meta.dirname, async (packageRoot) => {
  const fileTemplatesSrc = path.join(packageRoot, "file-templates");
  const fileTemplatesDst = path.join(packageRoot, "dist", "file-templates");
  await copyFileOrDirectory(fileTemplatesSrc, fileTemplatesDst);
});
