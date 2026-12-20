import { equal } from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import {
  deleteFileOrDirectory,
  isDirectory,
  isFile,
  isFileSystemRootDirectory,
  isSubdirectoryOf,
  makeDirectory,
  touch,
} from "../../src/functions/file.js";

describe("isSubdirectoryOf", () => {
  test("should return true for a child directory", () => {
    equal(isSubdirectoryOf("/foo/bar", "/foo"), true);
    equal(isSubdirectoryOf("/foo/bar/baz", "/foo"), true);
  });

  test("should return false for the same directory", () => {
    equal(isSubdirectoryOf("/foo", "/foo"), false);
  });

  test("should return false for a parent or sibling directory", () => {
    equal(isSubdirectoryOf("/foo", "/foo/bar"), false);
    equal(isSubdirectoryOf("/foo/baz", "/foo/bar"), false);
  });

  test("should return false for a sibling directory with a common prefix", () => {
    equal(isSubdirectoryOf("/foobar", "/foo"), false);
  });

  test("should handle a child directory whose name starts with two periods", () => {
    equal(isSubdirectoryOf("/foo/..bar", "/foo"), true);
  });
});

describe("isFileSystemRootDirectory", () => {
  test("should return true for the root directory", () => {
    const { root } = path.parse(process.cwd());
    equal(isFileSystemRootDirectory(root), true);
  });

  test("should return false for a non-root directory", () => {
    equal(isFileSystemRootDirectory(process.cwd()), false);
    equal(isFileSystemRootDirectory(os.tmpdir()), false);
  });
});

describe("file operations", () => {
  test("deleteFileOrDirectory should be a no-op for paths that do not exist", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
    try {
      await deleteFileOrDirectory(path.join(tempDir, "does-not-exist"));
    } finally {
      await fs.rm(tempDir, {
        force: true,
        recursive: true,
      });
    }
  });

  test("deleteFileOrDirectory should delete directories recursively", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
    const nestedDir = path.join(tempDir, "a", "b");
    await makeDirectory(nestedDir);
    equal(await isDirectory(nestedDir), true);

    await deleteFileOrDirectory(tempDir);
    equal(await isDirectory(tempDir), false);
  });

  test("touch should create a file that does not exist", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
    try {
      const filePath = path.join(tempDir, "foo.txt");
      await touch(filePath);
      equal(await isFile(filePath), true);

      await touch(filePath);
      equal(await isFile(filePath), true);
    } finally {
      await fs.rm(tempDir, {
        force: true,
        recursive: true,
      });
    }
  });
});
