import { noConsecutiveJSDoc } from "../../src/rules/no-consecutive-jsdoc.js";
import { ruleTester } from "../utils.js";

ruleTester.run("no-consecutive-jsdoc", noConsecutiveJSDoc, {
  valid: [
    {
      code: `
/** Foo. */
function foo() {}
      `,
    },
    {
      code: `
/** Foo. */
function foo() {}

/** Bar. */
function bar() {}
      `,
    },
    {
      code: `
/** This is a file overview. */

/** Foo. */
function foo() {}
      `,
    },
    {
      code: `
// Foo.
/** Bar. */
function bar() {}
      `,
    },
    {
      code: `
/* Foo. */
/** Bar. */
function bar() {}
      `,
    },
    {
      code: `
/** Foo. */
// Bar.
function foo() {}
      `,
    },
  ],

  invalid: [
    {
      code: `
/** Foo. */
/** Bar. */
function bar() {}
      `,
      errors: [
        {
          messageId: "isConsecutive",
          line: 2,
        },
      ],
    },
    {
      code: `
/** Foo. */ /** Bar. */
function bar() {}
      `,
      errors: [
        {
          messageId: "isConsecutive",
          line: 2,
        },
      ],
    },
    {
      code: `
/**
 * Foo.
 */
/**
 * Bar.
 */
function bar() {}
      `,
      errors: [
        {
          messageId: "isConsecutive",
          line: 2,
        },
      ],
    },
    {
      code: `
class Foo {
  /** Foo. */
  /** Bar. */
  bar() {}
}
      `,
      errors: [
        {
          messageId: "isConsecutive",
          line: 3,
        },
      ],
    },
    {
      code: `
/** Foo. */
/** Bar. */
/** Baz. */
function baz() {}
      `,
      errors: [
        {
          messageId: "isConsecutive",
          line: 2,
        },
        {
          messageId: "isConsecutive",
          line: 3,
        },
      ],
    },
  ],
});
