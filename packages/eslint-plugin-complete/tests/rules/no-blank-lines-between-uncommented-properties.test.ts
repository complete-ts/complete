import { noBlankLinesBetweenUncommentedProperties } from "../../src/rules/no-blank-lines-between-uncommented-properties.js";
import { ruleTester } from "../utils.js";

ruleTester.run(
  "no-blank-lines-between-uncommented-properties",
  noBlankLinesBetweenUncommentedProperties,
  {
    valid: [
      {
        name: "object without comments keeps its blank lines",
        code: `
const foo = {
  a: 1,

  b: 2,
};
        `,
      },
      {
        name: "blank lines around a commented property",
        code: `
const foo = {
  a: 1,

  /** Comment. */
  b: 2,

  c: 3,
};
        `,
      },
      {
        name: "line comment counts as a comment",
        code: `
const foo = {
  a: 1,

  // Comment.
  b: 2,

  c: 3,
};
        `,
      },
      {
        name: "no blank lines",
        code: `
const foo = {
  /** Comment. */
  a: 1,
  b: 2,
  c: 3,
};
        `,
      },
      {
        name: "blank line after a multi-line property",
        code: `
const foo = {
  /** Comment. */
  a: 1,
  b: [
    "error",
    {
      c: true,
    },
  ],

  d: 2,
};
        `,
      },
      {
        name: "nested object without comments is checked separately",
        code: `
const foo = {
  /** Comment. */
  a: {
    b: 1,

    c: 2,
  },
};
        `,
      },
    ],

    invalid: [
      {
        name: "blank line between uncommented properties",
        code: `
const foo = {
  a: 1,

  b: 2,

  /** Comment. */
  c: 3,
};
        `,
        output: `
const foo = {
  a: 1,
  b: 2,

  /** Comment. */
  c: 3,
};
        `,
        errors: [{ messageId: "blankLine" }],
      },
      {
        name: "trailing comment does not count",
        code: `
const foo = {
  /** Comment. */
  a: 1,

  b: 2, // Trailing comment.

  c: 3,
};
        `,
        output: `
const foo = {
  /** Comment. */
  a: 1,

  b: 2, // Trailing comment.
  c: 3,
};
        `,
        errors: [{ messageId: "blankLine" }],
      },
      {
        name: "multiple blank lines and spread elements",
        code: `
const foo = {
  /** Comment. */
  a: 1,

  ...bar,


  b: 2,
};
        `,
        output: `
const foo = {
  /** Comment. */
  a: 1,

  ...bar,
  b: 2,
};
        `,
        errors: [{ messageId: "blankLine" }],
      },
    ],
  },
);
