# complete/no-blank-lines-between-uncommented-properties

💼 This rule is enabled in the ✅ `recommended` config.

📝 Disallows blank lines between object properties without comments, in objects
that use comments to separate properties.

🔧 This rule is automatically fixable by the
[`--fix` CLI option](https://eslint.org/docs/latest/user-guide/command-line-interface#--fix).

<!-- end auto-generated rule header -->

Some objects use blank lines only to set off properties that have a comment,
like an ESLint config where some rules are documented. In those objects, a blank
line between two properties without comments is usually a mistake. This rule
only checks objects that have at least one property with a comment on the line
above it, so objects that use blank lines to group their properties are left
alone. A blank line after a property that spans multiple lines is also allowed.
Trailing comments do not count.

## Rule Details

```ts
// Bad
const rules = {
  "no-console": "error",

  "no-debugger": "error",

  /** Disabled since it is handled by TypeScript. */
  "no-undef": "off",
};

// Good
const rules = {
  "no-console": "error",
  "no-debugger": "error",

  /** Disabled since it is handled by TypeScript. */
  "no-undef": "off",
};
```

## Options

This rule is not configurable.

## Resources

- [How to use this rule](https://complete-ts.github.io/eslint-plugin-complete)
- [Rule source](https://github.com/complete-ts/complete/blob/main/packages/eslint-plugin-complete/src/rules/no-blank-lines-between-uncommented-properties.ts)
- [Test source](https://github.com/complete-ts/complete/blob/main/packages/eslint-plugin-complete/tests/rules/no-blank-lines-between-uncommented-properties.test.ts)
