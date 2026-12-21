import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { describe, test } from "node:test";
import {
  objectFilter,
  objectMap,
  reverseObject,
} from "../../src/functions/object.js";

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

describe("objectFilter", () => {
  test("should return the values that match the predicate", () => {
    const object = {
      a: 1,
      b: 2,
      c: 3,
    } as const;
    deepStrictEqual(
      objectFilter(object, (value) => value !== 2),
      [1, 3],
    );
  });

  test("should pass the key and the object to the predicate", () => {
    const object = {
      a: 1,
      b: 2,
    } as const;
    const result = objectFilter(object, (_value, key, originalObject) => {
      equal(originalObject, object);
      return key === "b";
    });
    deepStrictEqual(result, [2]);
  });

  test("should ignore inherited properties", () => {
    const prototype = { inherited: 1 };
    const object = Object.create(prototype) as Record<string, number>;
    object["own"] = 2;
    deepStrictEqual(
      objectFilter(object, () => true),
      [2],
    );
  });
});

describe("reverseObject", () => {
  test("should reverse the keys and values", () => {
    const object = {
      a: "x",
      b: "y",
    } as const;
    deepStrictEqual(reverseObject(object), {
      x: "a",
      y: "b",
    });
  });

  test("should throw on duplicate values", () => {
    const object = {
      a: "x",
      b: "x",
    } as const;
    throws(() => reverseObject(object));
  });

  test("should allow values that are names of object prototype properties", () => {
    const object = {
      a: "toString",
      b: "constructor",
    } as const;
    deepStrictEqual(reverseObject(object), {
      constructor: "b",
      toString: "a",
    });
  });
});
