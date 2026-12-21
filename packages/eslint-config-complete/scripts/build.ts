import { $, monorepoBuildScript } from "complete-node";

await monorepoBuildScript(import.meta.dirname, async () => {
  await $`bun run docs`;
});
