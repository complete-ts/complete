import { ok } from "node:assert/strict";
import { describe, test } from "node:test";
import { sleep } from "../../src/functions/time.js";

describe("sleep", () => {
  test("should wait for the specified amount of time", async () => {
    const startTime = Date.now();
    await sleep(0.05);
    const elapsedMilliseconds = Date.now() - startTime;
    ok(elapsedMilliseconds >= 40);
  });
});
