import { consistentObjectBraces } from "../../src/rules/consistent-object-braces.js";
import { ruleTester } from "../utils.js";

ruleTester.run("consistent-object-braces", consistentObjectBraces, {
  valid: [
    {
      code: `
const foo = { bar };
      `,
    },
    {
      code: `
const { foo } = bar;
      `,
    },
    {
      code: `
const {
  bar,
} = foo;
      `,
    },
    {
      code: `
const {} = foo;
      `,
    },
    {
      code: `
const foo = {
  bar,
  baz,
};
      `,
    },
    {
      code: `
const foo = {
  nested: {
    bar,
    baz
  },
};
      `,
    },
    {
      code: `
const foo = {
  plugins: {
    "complete-config": {
      rules: {
        "sort-base-rule-objects": sortBaseRuleObjects
      },
    },
  },
};
      `,
    },
    {
      code: `
ignore = Option.String("-i,--ignore", {
  description: "Comma separated list of file names to ignore.",
});
      `,
    },
    {
      code: `
someFunction({
  bar: "value",
}, anotherArgumentThatIsVeryLongIndeed, yetAnotherArgumentThatIsLong);
      `,
    },
  ],

  invalid: [
    {
      code: `
const someLongVariableNameForTesting = {
  bar: "value",
};
      `,
      output: `
const someLongVariableNameForTesting = { bar: "value" };
      `,
      errors: [{ messageId: "consistentObjectBraces" }],
    },
    {
      code: `
const foo = {
  bar
};
      `,
      output: `
const foo = { bar };
      `,
      errors: [{ messageId: "consistentObjectBraces" }],
    },
    {
      code: `
const foo = { bar, baz };
      `,
      output: `
const foo = {
  bar,
  baz,
};
      `,
      errors: [{ messageId: "consistentObjectBraces" }],
    },
    {
      code: `
const foo = { bar, baz, };
      `,
      output: `
const foo = {
  bar,
  baz,
};
      `,
      errors: [{ messageId: "consistentObjectBraces" }],
    },
    {
      code: `
const foo = {
  nested: { bar },
};
      `,
      output: `
const foo = {
  nested: {
    bar,
  },
};
      `,
      errors: [{ messageId: "consistentObjectBraces" }],
    },
    {
      code: `
const foo = { nested: { bar } };
      `,
      output: `
const foo = {
  nested: {
    bar,
  },
};
      `,
      errors: [
        { messageId: "consistentObjectBraces" },
        { messageId: "consistentObjectBraces" },
      ],
    },
    {
      code: `
const foo = {
  bar,
  baz };
      `,
      output: `
const foo = {
  bar,
  baz,
};
      `,
      errors: [{ messageId: "consistentObjectBraces" }],
    },
    {
      code: `
const foo = { bar,
  baz
};
      `,
      output: `
const foo = {
  bar,
  baz,
};
      `,
      errors: [{ messageId: "consistentObjectBraces" }],
    },
  ],
});
