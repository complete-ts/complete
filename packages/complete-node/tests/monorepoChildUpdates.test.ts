import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { describe, test } from "node:test";
import type { MonorepoChildPackage } from "../src/monorepoChildUpdates.js";
import {
  applyPendingUpdates,
  getExpectedVersion,
  getMonorepoChildPendingUpdates,
  getUnusedMonorepoDependencies,
} from "../src/monorepoChildUpdates.js";

const MONOREPO_DEPENDENCIES = {
  chalk: "5.0.0",
  typescript: "6.0.0",
} as const;

const CHILD_PACKAGE_JSON_ENTRIES = [
  [
    "package-a",
    {
      dependencies: {
        chalk: "5.0.0",
      },
      name: "package-a",
      version: "1.2.3",
    },
  ],
  [
    "package-b",
    {
      dependencies: {
        "package-a": "1.2.3",
      },
      devDependencies: {
        typescript: "6.0.0",
      },
      name: "package-b",
      version: "2.0.0",
    },
  ],
] as const;

const CHILD_PACKAGE_MAP = getChildPackageMap(CHILD_PACKAGE_JSON_ENTRIES);

/** The directory names intentionally do not match the package names. */
function getChildPackageMap(
  entries: ReadonlyArray<readonly [string, Record<string, unknown>]>,
): ReadonlyMap<string, MonorepoChildPackage> {
  return new Map(
    entries.map(([packageName, packageJSON], i) => [
      packageName,
      {
        packageJSON,
        packageJSONPath: `/monorepo/packages/directory-${i}/package.json`,
      },
    ]),
  );
}

describe("getExpectedVersion", () => {
  test("should get the version from the monorepo root", () => {
    equal(
      getExpectedVersion("chalk", MONOREPO_DEPENDENCIES, CHILD_PACKAGE_MAP),
      "5.0.0",
    );
  });

  test("should get the version from a monorepo package", () => {
    equal(
      getExpectedVersion("package-a", MONOREPO_DEPENDENCIES, CHILD_PACKAGE_MAP),
      "1.2.3",
    );
  });

  test("should throw for an unknown dependency", () => {
    throws(() =>
      getExpectedVersion("foo", MONOREPO_DEPENDENCIES, CHILD_PACKAGE_MAP),
    );
  });
});

describe("getUnusedMonorepoDependencies", () => {
  test("should return an empty array when every dependency is used", () => {
    deepStrictEqual(
      getUnusedMonorepoDependencies(MONOREPO_DEPENDENCIES, CHILD_PACKAGE_MAP),
      [],
    );
  });

  test("should return the unused dependencies", () => {
    deepStrictEqual(
      getUnusedMonorepoDependencies(
        {
          ...MONOREPO_DEPENDENCIES,
          diff: "8.0.0",
        },
        CHILD_PACKAGE_MAP,
      ),
      ["diff"],
    );
  });
});

describe("getMonorepoChildPendingUpdates", () => {
  test("should return no updates when everything is up to date", () => {
    const pendingUpdatesMap = getMonorepoChildPendingUpdates(
      MONOREPO_DEPENDENCIES,
      CHILD_PACKAGE_MAP,
    );
    equal(pendingUpdatesMap.size, 0);
  });

  test("should return the out of date dependencies", () => {
    const pendingUpdatesMap = getMonorepoChildPendingUpdates(
      {
        chalk: "5.1.0",
        typescript: "6.0.0",
      },
      getChildPackageMap([
        ...CHILD_PACKAGE_JSON_ENTRIES,
        [
          "package-a",
          {
            dependencies: {
              chalk: "5.0.0",
            },
            name: "package-a",
            version: "1.3.0",
          },
        ],
      ]),
    );

    deepStrictEqual(
      pendingUpdatesMap,
      new Map([
        [
          "package-a",
          [
            {
              depName: "chalk",
              depType: "dependencies",
              newVersion: "5.1.0",
              oldVersion: "5.0.0",
            },
          ],
        ],
        [
          "package-b",
          [
            {
              depName: "package-a",
              depType: "dependencies",
              newVersion: "1.3.0",
              oldVersion: "1.2.3",
            },
          ],
        ],
      ]),
    );
  });

  test("should skip local file dependencies", () => {
    const pendingUpdatesMap = getMonorepoChildPendingUpdates(
      MONOREPO_DEPENDENCIES,
      getChildPackageMap([
        [
          "package-a",
          {
            dependencies: {
              foo: "file:../foo",
            },
          },
        ],
      ]),
    );
    equal(pendingUpdatesMap.size, 0);
  });

  test("should throw for non-exact dependencies", () => {
    throws(() =>
      getMonorepoChildPendingUpdates(
        MONOREPO_DEPENDENCIES,
        getChildPackageMap([
          [
            "package-a",
            {
              dependencies: {
                chalk: "^5.0.0",
              },
            },
          ],
        ]),
      ),
    );
    throws(() =>
      getMonorepoChildPendingUpdates(
        MONOREPO_DEPENDENCIES,
        getChildPackageMap([
          [
            "package-a",
            {
              dependencies: {
                chalk: "~5.0.0",
              },
            },
          ],
        ]),
      ),
    );
  });
});

describe("applyPendingUpdates", () => {
  test("should apply the updates without modifying the original object", () => {
    const packageJSON = {
      dependencies: {
        chalk: "5.0.0",
        diff: "8.0.0",
      },
      name: "package-a",
    } as const;

    const newPackageJSON = applyPendingUpdates("package-a", packageJSON, [
      {
        depType: "dependencies",
        depName: "chalk",
        oldVersion: "5.0.0",
        newVersion: "5.1.0",
      },
    ]);

    deepStrictEqual(newPackageJSON, {
      dependencies: {
        chalk: "5.1.0",
        diff: "8.0.0",
      },
      name: "package-a",
    });
    equal(packageJSON.dependencies.chalk, "5.0.0");
  });

  test("should throw for a missing dependency field", () => {
    throws(() =>
      applyPendingUpdates("package-a", {}, [
        {
          depType: "devDependencies",
          depName: "chalk",
          oldVersion: "5.0.0",
          newVersion: "5.1.0",
        },
      ]),
    );
  });
});
