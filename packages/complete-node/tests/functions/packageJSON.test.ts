import { deepStrictEqual, equal, rejects } from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import {
  getPackageJSON,
  getPackageJSONDependencies,
  getPackageJSONField,
  getPackageJSONFieldMandatory,
  getPackageJSONFieldsMandatory,
  getPackageJSONScripts,
  getPackageJSONVersion,
  packageJSONHasCatalog,
  packageJSONHasDependency,
  packageJSONHasScript,
} from "../../src/functions/packageJSON.js";

const PACKAGE_JSON = {
  dependencies: {
    bar: "1.0.0",
  },
  devDependencies: {
    baz: "2.0.0",
  },
  name: "foo",
  private: true,
  scripts: {
    build: "tsc",
  },
  version: "1.2.3",
} as const;

describe("getPackageJSON", () => {
  test("should include the file path when the file is not valid JSON", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
    try {
      const packageJSONPath = path.join(tempDir, "package.json");
      await fs.writeFile(packageJSONPath, "{");
      await rejects(getPackageJSON(packageJSONPath), (error) => {
        equal(error instanceof Error, true);
        equal((error as Error).message.includes(packageJSONPath), true);
        equal((error as Error).cause instanceof SyntaxError, true);
        return true;
      });
    } finally {
      await fs.rm(tempDir, {
        force: true,
        recursive: true,
      });
    }
  });
});

describe("getPackageJSONDependencies", () => {
  test("should get the dependencies by default", async () => {
    deepStrictEqual(await getPackageJSONDependencies(PACKAGE_JSON), {
      bar: "1.0.0",
    });
  });

  test("should get a specific dependency type", async () => {
    deepStrictEqual(
      await getPackageJSONDependencies(PACKAGE_JSON, "devDependencies"),
      { baz: "2.0.0" },
    );
  });

  test("should return undefined for a missing dependency type", async () => {
    equal(
      await getPackageJSONDependencies(PACKAGE_JSON, "peerDependencies"),
      undefined,
    );
  });

  test("should throw for invalid dependencies", async () => {
    await rejects(getPackageJSONDependencies({ dependencies: "foo" }));
    await rejects(
      getPackageJSONDependencies({
        dependencies: {
          foo: 1,
        },
      }),
    );
  });
});

describe("getPackageJSONField", () => {
  test("should get a string field", async () => {
    equal(await getPackageJSONField(PACKAGE_JSON, "name"), "foo");
  });

  test("should return undefined for a missing field", async () => {
    equal(await getPackageJSONField(PACKAGE_JSON, "description"), undefined);
  });

  test("should throw for a non-string field", async () => {
    await rejects(getPackageJSONField(PACKAGE_JSON, "private"));
  });
});

describe("getPackageJSONFieldMandatory", () => {
  test("should get a string field", async () => {
    equal(await getPackageJSONFieldMandatory(PACKAGE_JSON, "name"), "foo");
  });

  test("should throw for a missing field", async () => {
    await rejects(getPackageJSONFieldMandatory(PACKAGE_JSON, "description"));
  });
});

describe("getPackageJSONFieldsMandatory", () => {
  test("should get multiple string fields", async () => {
    deepStrictEqual(
      await getPackageJSONFieldsMandatory(PACKAGE_JSON, "name", "version"),
      {
        name: "foo",
        version: "1.2.3",
      },
    );
  });

  test("should throw for a missing field", async () => {
    await rejects(
      getPackageJSONFieldsMandatory(PACKAGE_JSON, "name", "description"),
    );
  });
});

describe("getPackageJSONScripts", () => {
  test("should get the scripts", async () => {
    deepStrictEqual(await getPackageJSONScripts(PACKAGE_JSON), {
      build: "tsc",
    });
  });

  test("should return undefined if there are no scripts", async () => {
    equal(await getPackageJSONScripts({}), undefined);
  });

  test("should throw for invalid scripts", async () => {
    await rejects(getPackageJSONScripts({ scripts: [] }));
    await rejects(
      getPackageJSONScripts({
        scripts: {
          build: 1,
        },
      }),
    );
  });
});

describe("getPackageJSONVersion", () => {
  test("should get the version", async () => {
    equal(await getPackageJSONVersion(PACKAGE_JSON), "1.2.3");
  });

  test("should throw for a missing version", async () => {
    await rejects(getPackageJSONVersion({}));
  });
});

describe("packageJSONHasCatalog", () => {
  test("should return true if there is a catalog", async () => {
    equal(
      await packageJSONHasCatalog({
        workspaces: {
          catalog: {},
          packages: ["packages/*"],
        },
      }),
      true,
    );
  });

  test("should return false if there is no catalog", async () => {
    equal(await packageJSONHasCatalog(PACKAGE_JSON), false);
    equal(await packageJSONHasCatalog({ workspaces: ["packages/*"] }), false);
  });
});

describe("packageJSONHasDependency", () => {
  test("should find a dependency", async () => {
    equal(await packageJSONHasDependency(PACKAGE_JSON, "bar"), true);
    equal(
      await packageJSONHasDependency(PACKAGE_JSON, "baz", "devDependencies"),
      true,
    );
  });

  test("should not find a missing dependency", async () => {
    equal(await packageJSONHasDependency(PACKAGE_JSON, "baz"), false);
    equal(
      await packageJSONHasDependency(PACKAGE_JSON, "bar", "peerDependencies"),
      false,
    );
  });
});

describe("packageJSONHasScript", () => {
  test("should find a script", async () => {
    equal(await packageJSONHasScript(PACKAGE_JSON, "build"), true);
  });

  test("should not find a missing script", async () => {
    equal(await packageJSONHasScript(PACKAGE_JSON, "lint"), false);
    equal(await packageJSONHasScript({}, "build"), false);
  });
});
