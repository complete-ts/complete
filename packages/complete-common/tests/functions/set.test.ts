import { deepStrictEqual } from "node:assert/strict";
import { describe, test } from "node:test";
import { combineSets } from "../../src/functions/set.js";

describe("combineSets", () => {
  test("should combine the sets", () => {
    const result = combineSets(new Set([1, 2]), new Set([2, 3]), new Set([4]));
    deepStrictEqual(result, new Set([1, 2, 3, 4]));
  });
});
