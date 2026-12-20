import { doesNotThrow, throws } from "node:assert/strict";
import { describe, test } from "node:test";
import {
  assertArray,
  assertArrayBoolean,
  assertArrayNonEmpty,
  assertArrayNumber,
  assertArrayObject,
  assertArrayString,
} from "../../src/functions/assert.js";

describe("assertArray", () => {
  test("should not throw for arrays", () => {
    doesNotThrow(() => {
      assertArray([] as unknown, "");
    });
  });

  test("should throw for non-arrays", () => {
    throws(() => {
      assertArray({}, "");
    });
  });
});

describe("assertArrayBoolean", () => {
  test("should not throw for boolean arrays", () => {
    doesNotThrow(() => {
      assertArrayBoolean([true, false] as unknown, "");
    });
  });

  test("should throw for other arrays", () => {
    throws(() => {
      assertArrayBoolean([true, 1] as unknown, "");
    });
  });
});

describe("assertArrayNonEmpty", () => {
  test("should not throw for non-empty arrays", () => {
    doesNotThrow(() => {
      assertArrayNonEmpty([1] as unknown, "");
    });
  });

  test("should throw for empty arrays", () => {
    throws(() => {
      assertArrayNonEmpty([] as unknown, "");
    });
  });
});

describe("assertArrayNumber", () => {
  test("should not throw for number arrays", () => {
    doesNotThrow(() => {
      assertArrayNumber([1, 2] as unknown, "");
    });
  });

  test("should throw for other arrays", () => {
    throws(() => {
      assertArrayNumber([1, "2"] as unknown, "");
    });
  });
});

describe("assertArrayObject", () => {
  test("should not throw for object arrays", () => {
    doesNotThrow(() => {
      assertArrayObject([{}, { foo: 1 }] as unknown, "");
    });
  });

  test("should throw for other arrays", () => {
    throws(() => {
      assertArrayObject([{}, 1] as unknown, "");
    });
  });
});

describe("assertArrayString", () => {
  test("should not throw for string arrays", () => {
    doesNotThrow(() => {
      assertArrayString(["a", "b"] as unknown, "");
    });
  });

  test("should throw for other arrays", () => {
    throws(() => {
      assertArrayString(["a", 1] as unknown, "");
    });
  });
});
