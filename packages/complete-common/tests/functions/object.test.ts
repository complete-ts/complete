import { deepStrictEqual } from "node:assert/strict";
import { describe, test } from "node:test";
import { objectMap } from "../../src/functions/object.js";

describe("objectMap", () => {
  test("should map the values of an object", () => {
    const object = {
      a: 1,
      b: 2,
    } as const;
    const result = objectMap(object, (_key, value) => value * 10);
    deepStrictEqual(result, {
      a: 10,
      b: 20,
    });
  });

  test("should pass the key to the callback", () => {
    const object = {
      a: 1,
      b: 2,
    } as const;
    const result = objectMap(object, (key, value) => `${key}${value}`);
    deepStrictEqual(result, {
      a: "a1",
      b: "b2",
    });
  });

  test("should work with an empty object", () => {
    const result = objectMap({}, (_key, value) => value);
    deepStrictEqual(result, {});
  });
});
