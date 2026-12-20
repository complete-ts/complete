import { equal, notEqual, ok, throws } from "node:assert/strict";
import { describe, test } from "node:test";
import { getRandomInt } from "../../src/functions/random.js";
import { repeat } from "../../src/functions/utils.js";

describe("getRandomInt", () => {
  test("should return an integer in the inclusive range", () => {
    repeat(100, () => {
      const randomInt = getRandomInt(1, 3);
      ok(Number.isSafeInteger(randomInt));
      ok(randomInt >= 1 && randomInt <= 3);
    });
  });

  test("should work when min is greater than max", () => {
    repeat(100, () => {
      const randomInt = getRandomInt(3, 1);
      ok(randomInt >= 1 && randomInt <= 3);
    });
  });

  test("should skip exceptions", () => {
    repeat(100, () => {
      notEqual(getRandomInt(1, 4, [2]), 2);
    });
  });

  test("should return the only non-exception", () => {
    repeat(100, () => {
      equal(getRandomInt(1, 3, [1, 3]), 2);
    });
  });

  test("should ignore exceptions outside of the range", () => {
    equal(getRandomInt(5, 5, [1, 2, 3, 4, 6]), 5);
  });

  test("should throw if every integer is an exception", () => {
    throws(() => getRandomInt(1, 3, [1, 2, 3]));
    throws(() => getRandomInt(1, 1, [1]));
  });
});
