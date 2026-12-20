/* eslint-disable complete/no-number-enums */

import { deepStrictEqual } from "node:assert/strict";
import { describe, test } from "node:test";
import {
  getEnumEntries,
  getEnumKeys,
  getEnumValues,
} from "../../src/functions/enums.js";

enum NumberEnum {
  Foo = 0,
  Bar = 1,
  Baz = 10,
}

enum StringEnum {
  Foo = "Foo",
  Bar = "Bar",
}

describe("getEnumEntries", () => {
  test("should work with number enums", () => {
    deepStrictEqual(getEnumEntries(NumberEnum), [
      ["Foo", 0],
      ["Bar", 1],
      ["Baz", 10],
    ]);
  });

  test("should work with string enums", () => {
    deepStrictEqual(getEnumEntries(StringEnum), [
      ["Foo", "Foo"],
      ["Bar", "Bar"],
    ]);
  });
});

describe("getEnumKeys", () => {
  test("should work with number enums", () => {
    deepStrictEqual(getEnumKeys(NumberEnum), ["Foo", "Bar", "Baz"]);
  });

  test("should work with string enums", () => {
    deepStrictEqual(getEnumKeys(StringEnum), ["Foo", "Bar"]);
  });
});

describe("getEnumValues", () => {
  test("should work with number enums", () => {
    deepStrictEqual(getEnumValues(NumberEnum), [0, 1, 10]);
  });

  test("should work with string enums", () => {
    deepStrictEqual(getEnumValues(StringEnum), ["Foo", "Bar"]);
  });
});
