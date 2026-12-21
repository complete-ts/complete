import { deepStrictEqual, equal, rejects } from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { PackageManager } from "../../src/enums/PackageManager.js";
import {
  getPackageManagerAddCommand,
  getPackageManagerAddDevCommand,
  getPackageManagerExecCommand,
  getPackageManagerForProject,
  getPackageManagerForProjectOrDefault,
  getPackageManagerInstallArgs,
  getPackageManagerInstallCICommand,
  getPackageManagerInstallCommand,
  getPackageManagerLockFileName,
  getPackageManagerLockFileNames,
  getPackageManagerPublishCommand,
  getPackageManagerRunArgs,
} from "../../src/functions/packageManager.js";

describe("getPackageManagerAddCommand", () => {
  test("should return the add command", () => {
    equal(
      getPackageManagerAddCommand(PackageManager.npm, "foo"),
      "npm install foo --save",
    );
    equal(
      getPackageManagerAddCommand(PackageManager.yarn, "foo"),
      "yarn add foo",
    );
    equal(
      getPackageManagerAddCommand(PackageManager.pnpm, "foo"),
      "pnpm add foo",
    );
    equal(
      getPackageManagerAddCommand(PackageManager.bun, "foo"),
      "bun add foo",
    );
  });
});

describe("getPackageManagerAddDevCommand", () => {
  test("should return the add development command", () => {
    equal(
      getPackageManagerAddDevCommand(PackageManager.npm, "foo"),
      "npm install foo --save-dev",
    );
    equal(
      getPackageManagerAddDevCommand(PackageManager.yarn, "foo"),
      "yarn add foo --dev",
    );
    equal(
      getPackageManagerAddDevCommand(PackageManager.pnpm, "foo"),
      "pnpm add foo --save-dev",
    );
    equal(
      getPackageManagerAddDevCommand(PackageManager.bun, "foo"),
      "bun add foo --dev",
    );
  });
});

describe("getPackageManagerExecCommand", () => {
  test("should return the exec command", () => {
    equal(getPackageManagerExecCommand(PackageManager.npm), "npx");
    equal(getPackageManagerExecCommand(PackageManager.pnpm), "pnpm exec");
    equal(getPackageManagerExecCommand(PackageManager.bun), "bunx");
  });
});

describe("getPackageManagerInstallCICommand", () => {
  test("should return the CI install command", () => {
    equal(getPackageManagerInstallCICommand(PackageManager.npm), "npm ci");
    equal(getPackageManagerInstallCICommand(PackageManager.bun), "bun ci");
  });
});

describe("getPackageManagerInstallCommand", () => {
  test("should return the install command", () => {
    equal(getPackageManagerInstallCommand(PackageManager.npm), "npm install");
    equal(getPackageManagerInstallCommand(PackageManager.bun), "bun install");
  });
});

describe("getPackageManagerLockFileName", () => {
  test("should return the lock file name", () => {
    equal(
      getPackageManagerLockFileName(PackageManager.npm),
      "package-lock.json",
    );
    equal(getPackageManagerLockFileName(PackageManager.yarn), "yarn.lock");
    equal(getPackageManagerLockFileName(PackageManager.pnpm), "pnpm-lock.yaml");
    equal(getPackageManagerLockFileName(PackageManager.bun), "bun.lock");
  });
});

describe("getPackageManagerLockFileNames", () => {
  test("should return every lock file name", () => {
    deepStrictEqual(getPackageManagerLockFileNames(), [
      "package-lock.json",
      "yarn.lock",
      "pnpm-lock.yaml",
      "bun.lock",
    ]);
  });
});

describe("getPackageManagerForProject", () => {
  test("should detect the package manager from the lock file", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
    try {
      equal(await getPackageManagerForProject(tempDir), undefined);

      await fs.writeFile(path.join(tempDir, "bun.lock"), "");
      equal(await getPackageManagerForProject(tempDir), PackageManager.bun);

      await fs.writeFile(path.join(tempDir, "package-lock.json"), "");
      await rejects(getPackageManagerForProject(tempDir));
    } finally {
      await fs.rm(tempDir, {
        force: true,
        recursive: true,
      });
    }
  });
});

describe("getPackageManagerForProjectOrDefault", () => {
  test("should default to npm when there is no lock file", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
    try {
      equal(
        await getPackageManagerForProjectOrDefault(tempDir),
        PackageManager.npm,
      );

      await fs.writeFile(path.join(tempDir, "pnpm-lock.yaml"), "");
      equal(
        await getPackageManagerForProjectOrDefault(tempDir),
        PackageManager.pnpm,
      );
    } finally {
      await fs.rm(tempDir, {
        force: true,
        recursive: true,
      });
    }
  });
});

describe("getPackageManagerRunArgs", () => {
  test("should return the run arguments", () => {
    deepStrictEqual(getPackageManagerRunArgs(PackageManager.bun, "build"), [
      "bun",
      "run",
      "build",
    ]);
  });
});

describe("getPackageManagerInstallArgs", () => {
  test("should return the install arguments", () => {
    deepStrictEqual(getPackageManagerInstallArgs(PackageManager.npm), [
      "npm",
      "install",
    ]);
    deepStrictEqual(getPackageManagerInstallArgs(PackageManager.bun), [
      "bun",
      "install",
    ]);
  });
});

describe("getPackageManagerPublishCommand", () => {
  test("should return the publish command", () => {
    equal(getPackageManagerPublishCommand(PackageManager.npm), "npm");
    equal(getPackageManagerPublishCommand(PackageManager.yarn), "npm");
    equal(getPackageManagerPublishCommand(PackageManager.pnpm), "npm");
    equal(getPackageManagerPublishCommand(PackageManager.bun), "bun");
  });
});
