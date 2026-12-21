import { equal, rejects } from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import {
  deleteLineInFile,
  readFile,
  replaceLineInFile,
} from "../../src/functions/readWrite.js";

async function withTempFile(
  contents: string,
  callback: (filePath: string) => Promise<void>,
) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
  try {
    const filePath = path.join(tempDir, "foo.txt");
    await fs.writeFile(filePath, contents);
    await callback(filePath);
  } finally {
    await fs.rm(tempDir, {
      force: true,
      recursive: true,
    });
  }
}

describe("deleteLineInFile", () => {
  test("should delete the line", async () => {
    await withTempFile("a\nb\nc", async (filePath) => {
      await deleteLineInFile(filePath, 2);
      equal(await readFile(filePath), "a\nc");
    });
  });

  test("should throw for a line that does not exist", async () => {
    await withTempFile("a\nb", async (filePath) => {
      await rejects(deleteLineInFile(filePath, 3), /Failed to delete line 3/v);
      await rejects(deleteLineInFile(filePath, 0), /Failed to delete line 0/v);
      equal(await readFile(filePath), "a\nb");
    });
  });
});

describe("replaceLineInFile", () => {
  test("should replace the line", async () => {
    await withTempFile("a\nb\nc", async (filePath) => {
      await replaceLineInFile(filePath, 3, "d");
      equal(await readFile(filePath), "a\nb\nd");
    });
  });

  test("should throw for a line that does not exist", async () => {
    await withTempFile("a\nb", async (filePath) => {
      await rejects(
        replaceLineInFile(filePath, 3, "d"),
        /Failed to replace line 3/v,
      );
    });
  });
});
