import { deepStrictEqual, equal } from "node:assert/strict";
import { describe, test } from "node:test";
import {
  arrayRemoveAllInPlace,
  filterAsync,
  filterMap,
  filterMapAsync,
  unique,
} from "../../src/functions/array.js";
import {
  isArray,
  isArrayBoolean,
  isArrayNumber,
  isArrayObject,
  isArrayString,
} from "../../src/functions/types.js";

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

describe("isArray", () => {
  test("should accept arrays", () => {
    equal(isArray([]), true);
    equal(isArray([1, "a"]), true);
  });

  test("should reject non-arrays", () => {
    equal(isArray({}), false);
    equal(isArray("foo"), false);
    equal(isArray(undefined), false);
  });
});

describe("isArrayBoolean", () => {
  test("should accept an array of booleans", () => {
    equal(isArrayBoolean([true, false]), true);
    equal(isArrayBoolean([]), true);
  });

  test("should reject other values", () => {
    equal(isArrayBoolean([true, 1]), false);
    equal(isArrayBoolean(true), false);
  });
});

describe("isArrayObject", () => {
  test("should accept an array of objects", () => {
    equal(isArrayObject([{}, { foo: 1 }]), true);
  });

  test("should reject other values", () => {
    equal(isArrayObject([{}, 1]), false);
    equal(isArrayObject({}), false);
  });
});

describe("isArrayString", () => {
  test("should accept an array of strings", () => {
    equal(isArrayString(["a", "b"]), true);
  });

  test("should reject other values", () => {
    equal(isArrayString(["a", 1]), false);
    equal(isArrayString("a"), false);
  });
});

describe("arrayRemoveAllInPlace", () => {
  test("should remove every matching element", () => {
    const array = [1, 2, 1, 3, 1, 2];
    const removed = arrayRemoveAllInPlace(array, 1, 2);
    equal(removed, true);
    deepStrictEqual(array, [3]);
  });

  test("should keep the order of the remaining elements", () => {
    const array = ["a", "b", "c", "b", "d", "e"];
    const removed = arrayRemoveAllInPlace(array, "b", "e");
    equal(removed, true);
    deepStrictEqual(array, ["a", "c", "d"]);
  });

  test("should return false if nothing was removed", () => {
    const array = [1, 2, 3];
    const removed = arrayRemoveAllInPlace(array, 4);
    equal(removed, false);
    deepStrictEqual(array, [1, 2, 3]);
  });
});

describe("filterAsync", () => {
  test("should filter elements", async () => {
    const result = await filterAsync([1, 2, 3, 4], async (element) => {
      await Promise.resolve();
      return element % 2 === 0;
    });
    deepStrictEqual(result, [2, 4]);
  });
});

describe("filterMapAsync", () => {
  test("should filter and map elements", async () => {
    const result = await filterMapAsync([1, 2, 3, 4], async (element) => {
      await Promise.resolve();
      return element % 2 === 0 ? element * 10 : undefined;
    });
    deepStrictEqual(result, [20, 40]);
  });
});

describe("filterMap", () => {
  test("should filter and map elements", () => {
    const result = filterMap([1, 2, 3, 4], (element) =>
      element % 2 === 0 ? element * 10 : undefined,
    );
    deepStrictEqual(result, [20, 40]);
  });

  test("should pass the index and the array to the predicate", () => {
    const array = ["a", "b"];
    const result = filterMap(array, (element, index, originalArray) => {
      equal(originalArray, array);
      return `${element}${index}`;
    });
    deepStrictEqual(result, ["a0", "b1"]);
  });
});
