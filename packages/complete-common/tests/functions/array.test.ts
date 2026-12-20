import { deepStrictEqual, equal } from "node:assert/strict";
import { describe, test } from "node:test";
import { isArrayNumber, unique } from "../../src/functions/array.js";

describe("unique", () => {
  test("should sort unique strings", () => {
    const result = unique(["b", "a", "b", "c", "a"]);
    deepStrictEqual(result, ["a", "b", "c"]);
  });

  test("should sort unique numbers", () => {
    const result = unique([10, 2, 1, 10, 2]);
    deepStrictEqual(result, [1, 2, 10]);
  });
});

describe("isArrayNumber", () => {
  test("should accept an array of numbers", () => {
    equal(isArrayNumber([1, 2, 3]), true);
  });

  test("should reject an array of strings", () => {
    equal(isArrayNumber(["1", "2"]), false);
  });
});
