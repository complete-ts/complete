import { deepStrictEqual, rejects } from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { getJSONC } from "../../src/functions/jsonc.js";

async function withTempFile(
  contents: string,
  callback: (filePath: string) => Promise<void>,
) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "complete-node-"));
  try {
    const filePath = path.join(tempDir, "foo.jsonc");
    await fs.writeFile(filePath, contents);
    await callback(filePath);
  } finally {
    await fs.rm(tempDir, {
      force: true,
      recursive: true,
    });
  }
}

describe("getJSONC", () => {
  test("should parse a file with comments and trailing commas", async () => {
    await withTempFile(
      '{\n  // comment\n  "foo": 1,\n  "bar": [true,],\n}\n',
      async (filePath) => {
        deepStrictEqual(await getJSONC(filePath), {
          bar: [true],
          foo: 1,
        });
      },
    );
  });

  test("should throw for a malformed file", async () => {
    await withTempFile('{ "foo": 1, "bar": }', async (filePath) => {
      await rejects(getJSONC(filePath), (error: unknown) => {
        const { message } = error as Error;
        return message.includes(filePath) && message.includes("ValueExpected");
      });
    });
  });
});
