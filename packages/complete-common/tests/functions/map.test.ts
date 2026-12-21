import { deepStrictEqual, equal } from "node:assert/strict";
import { describe, test } from "node:test";
import { mapFilter } from "../../src/functions/map.js";

describe("mapFilter", () => {
  test("should return the values that match the predicate", () => {
    const map = new Map([
      ["a", 1],
      ["b", 2],
      ["c", 3],
    ]);
    deepStrictEqual(
      mapFilter(map, (value) => value !== 2),
      [1, 3],
    );
  });

  test("should pass the key and the map to the predicate", () => {
    const map = new Map([
      ["a", 1],
      ["b", 2],
    ]);
    const result = mapFilter(map, (_value, key, originalMap) => {
      equal(originalMap, map);
      return key === "b";
    });
    deepStrictEqual(result, [2]);
  });
});
