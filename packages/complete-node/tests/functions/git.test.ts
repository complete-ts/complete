import { equal } from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { isGitRepository } from "../../src/functions/git.js";

describe("isGitRepository", () => {
  test("should return true inside of a Git repository", async () => {
    equal(await isGitRepository(import.meta.dirname), true);
  });

  test("should return false outside of a Git repository", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
    try {
      equal(await isGitRepository(tempDir), false);
    } finally {
      await fs.rm(tempDir, {
        force: true,
        recursive: true,
      });
    }
  });
});
