import { strictArrayMethods } from "../../src/rules/strict-array-methods.js";
import { ruleTester } from "../utils.js";

ruleTester.run("strict-array-methods", strictArrayMethods, {
  valid: [
    {
      code: `
const numbers: number[] = [];
const filteredNumbers = numbers.filter((element) => {
  return element !== 0;
});
      `,
    },
    {
      code: `
const numbers: number[] = [];
function filterFunc(element: number) {
  return element !== 0;
}
const filteredNumbers = numbers.filter(filterFunc);
      `,
    },
    {
      code: `
const numbers: number[] = [];
function filterFunc(element: number): boolean {
  return element !== 0;
}
const filteredNumbers = numbers.filter(filterFunc);
      `,
    },
    {
      code: `
declare const numbers: number[];
declare const methodName: "filter";
const filteredNumbers = numbers[methodName]((element) => element);
      `,
    },
    {
      code: `
declare const numbers: readonly number[];
const hasZero = numbers.some((element) => element === 0);
      `,
    },
  ],

  invalid: [
    {
      code: `
declare const numbers: [number, number];
const filteredNumbers = numbers.filter((element) => element);
      `,
      errors: [{ messageId: "conditionError" }],
    },
    {
      code: `
declare const numbers: number[] | string[];
const foundElement = numbers.find((element) => element);
      `,
      errors: [{ messageId: "conditionError" }],
    },
    {
      code: `
function foo<T extends number[]>(numbers: T) {
  return numbers.every((element) => element);
}
      `,
      errors: [{ messageId: "conditionError" }],
    },
    {
      code: `
const numbers: number[] = [];
const filteredNumbers = numbers.filter((element) => {
  return element;
});
      `,
      errors: [{ messageId: "conditionError" }],
    },
    {
      code: `
const numbers: number[] = [];
function filterFunc(element: number) {
  return element;
}
const filteredNumbers = numbers.filter(filterFunc);
      `,
      errors: [{ messageId: "conditionError" }],
    },
    {
      code: `
const numbers: number[] = [];
function filterFunc(element: number): number {
  return element;
}
const filteredNumbers = numbers.filter(filterFunc);
      `,
      errors: [{ messageId: "conditionError" }],
    },
  ],
});
