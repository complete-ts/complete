import type {
  InvalidTestCase,
  ValidTestCase,
} from "@typescript-eslint/rule-tester";
import type {
  MessageIds,
  Options,
} from "../../src/rules/no-explicit-array-loops.js";
import { noExplicitArrayLoops } from "../../src/rules/no-explicit-array-loops.js";
import { ruleTester } from "../utils.js";

const valid: Array<ValidTestCase<Options>> = [];
const invalid: Array<InvalidTestCase<MessageIds, Options>> = [];

valid.push({
  name: "Implicit iteration over array",
  code: `
const myArray = [1, 2, 3];
for (const element of myArray) {}
  `,
});

valid.push({
  name: "Implicit iteration over read-only array",
  code: `
const MY_ARRAY = [1, 2, 3] as const;
for (const element of MY_ARRAY) {}
  `,
});

valid.push({
  name: "Implicit iteration over map",
  code: `
const myMap = new Map<string, string>();
for (const [key, value] of myMap) {}
  `,
});

valid.push({
  name: "Implicit iteration over read-only map",
  code: `
const MY_MAP: ReadonlyMap<string, string> = new Map();
for (const [key, value] of MY_MAP) {}
  `,
});

valid.push({
  name: "Implicit iteration over set",
  code: `
const mySet = new Set<string>();
for (const value of mySet) {}
  `,
});

valid.push({
  name: "Implicit iteration over read-only set",
  code: `
const MY_SET = new ReadonlySet<string>();
for (const value of MY_SET) {}
  `,
});

valid.push({
  name: "Explicit iteration over map",
  code: `
const myMap = new Map<string, string>();
for (const element of myMap.entries()) {}
  `,
});

valid.push({
  name: "Explicit iteration over read-only map",
  code: `
const MY_MAP: ReadonlyMap<string, string> = new Map();
for (const [key, value] of MY_MAP.entries()) {}
  `,
});

valid.push({
  name: "Explicit iteration over set",
  code: `
const mySet = new Set<string>();
for (const value of mySet.values()) {}
  `,
});

valid.push({
  name: "Explicit iteration over read-only set",
  code: `
const MY_SET: ReadonlySet<string> = new Set();
for (const value of MY_SET.values()) {}
  `,
});

invalid.push({
  name: "Explicit iteration over array",
  code: `
const myArray = [1, 2, 3];
for (const element of myArray.values()) {}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
const myArray = [1, 2, 3];
for (const element of myArray) {}
  `,
});

invalid.push({
  name: "Explicit iteration over read-only array",
  code: `
const MY_ARRAY: readonly number[] = [1, 2, 3];
for (const element of MY_ARRAY.values()) {}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
const MY_ARRAY: readonly number[] = [1, 2, 3];
for (const element of MY_ARRAY) {}
  `,
});

invalid.push({
  name: "Explicit iteration over array as const",
  code: `
const MY_ARRAY = [1, 2, 3] as const;
for (const element of MY_ARRAY.values()) {}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
const MY_ARRAY = [1, 2, 3] as const;
for (const element of MY_ARRAY) {}
  `,
});

valid.push({
  name: "Iterating over a method with an argument",
  code: `
const data = "1a2a3";
for (const line of data.split("a")) {}
  `,
});

invalid.push({
  name: "Using Object.values",
  code: `
const myArray = [1, 2, 3];
for (const element of Object.values(myArray)) {}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
const myArray = [1, 2, 3];
for (const element of myArray) {}
  `,
});

invalid.push({
  name: "Explicit iteration over array with spacing",
  code: `
const myArray = [1, 2, 3];
for (const element of myArray .values( )) {}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
const myArray = [1, 2, 3];
for (const element of myArray) {}
  `,
});

invalid.push({
  name: "Explicit iteration over array with optional chaining",
  code: `
const myArray = [1, 2, 3];
for (const element of myArray?.values()) {}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
const myArray = [1, 2, 3];
for (const element of myArray) {}
  `,
});

invalid.push({
  name: "Explicit iteration over array class property",
  code: `
class Foo {
  myArray = [1, 2, 3];

  bar() {
    for (const element of this.myArray.values()) {}
  }
}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
class Foo {
  myArray = [1, 2, 3];

  bar() {
    for (const element of this.myArray) {}
  }
}
  `,
});

invalid.push({
  name: "Explicit iteration over tuple",
  code: `
declare const myTuple: [number, string];
for (const element of myTuple.values()) {}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
declare const myTuple: [number, string];
for (const element of myTuple) {}
  `,
});

invalid.push({
  name: "Explicit iteration over generic array",
  code: `
function foo<T extends number[]>(myArray: T) {
  for (const element of myArray.values()) {}
}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
function foo<T extends number[]>(myArray: T) {
  for (const element of myArray) {}
}
  `,
});

valid.push({
  name: "Iterating over a computed method",
  code: `
declare const myArray: number[];
declare const values: "values";
for (const element of myArray[values]()) {}
  `,
});

invalid.push({
  name: "Using Object.values with a class property",
  code: `
class Foo {
  myArray = [1, 2, 3];

  bar() {
    for (const element of Object.values(this.myArray)) {}
  }
}
  `,
  errors: [{ messageId: "noExplicitArray" }],
  output: `
class Foo {
  myArray = [1, 2, 3];

  bar() {
    for (const element of this.myArray) {}
  }
}
  `,
});

ruleTester.run("no-explicit-array-loops", noExplicitArrayLoops, {
  valid,
  invalid,
});
