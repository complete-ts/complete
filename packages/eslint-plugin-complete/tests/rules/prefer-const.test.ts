import { preferConst } from "../../src/rules/prefer-const.js";
import { ruleTester } from "../utils.js";

ruleTester.run("prefer-const", preferConst, {
  valid: [
    {
      code: `
const a = 1;
      `,
    },
    {
      code: `
declare const foo: { a: number; b: number };
let { a, b } = foo;
a = 2;
console.log(a, b);
      `,
      options: [{ destructuring: "all" }],
    },
  ],

  invalid: [
    {
      code: `
let a = 1;
      `,
      errors: [{ messageId: "useConst" }],
    },
    {
      code: `
declare const foo: { a: number; b: number };
let { a, b } = foo;
a = 2;
console.log(a, b);
      `,
      errors: [{ messageId: "useConst" }],
    },
  ],
});
