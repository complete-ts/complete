# complete/no-unnecessary-assignment

💼 This rule is enabled in the ✅ `recommended` config.

📝 Disallows useless assignments.

💭 This rule requires
[type information](https://typescript-eslint.io/linting/typed-linting).

<!-- end auto-generated rule header -->

## Rule Details

Sometimes, refactoring can lead to assignment statements that were once useful
but are now redundant. This rule helps you clean up the dead code in a similar
way that the
[`@typescript-eslint/no-unnecessary-condition`](https://typescript-eslint.io/rules/no-unnecessary-condition/)
rule does.

```ts
// Bad
declare let foo: 1;
declare let bar: 1;
foo = bar;

// Bad
declare let foo: number;
foo += 0;

// Bad
declare let foo: string;
foo += "";

// Bad
declare const foo: boolean;
const bar = foo || false;
const baz = foo && true;

// Bad
declare const foo: string;
const bar = foo || "";

// Bad
declare const foo: string | null;
const bar = foo ?? null;

// Bad
declare const foo: string | undefined;
const bar = foo ?? undefined;
```

Note that while "<<" is technically a useless operator when combined with 0,
this rule will not report on it so that bit flag enums will not cause false
positives.

Similarly, this rule will not report on `foo || 0`, because it replaces `NaN`
with 0.

## Options

This rule is not configurable.

## Resources

- [How to use this rule](https://complete-ts.github.io/eslint-plugin-complete)
- [Rule source](https://github.com/complete-ts/complete/blob/main/packages/eslint-plugin-complete/src/rules/no-unnecessary-assignment.ts)
- [Test source](https://github.com/complete-ts/complete/blob/main/packages/eslint-plugin-complete/tests/rules/no-unnecessary-assignment.test.ts)
