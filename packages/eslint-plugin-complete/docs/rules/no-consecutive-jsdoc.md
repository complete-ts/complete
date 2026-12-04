# complete/no-consecutive-jsdoc

💼 This rule is enabled in the ✅ `recommended` config.

📝 Disallows a JSDoc comment directly above another JSDoc comment.

<!-- end auto-generated rule header -->

TypeScript and editors use only the JSDoc comment that is directly above a
declaration. When two JSDoc comments are next to each other, the first one does
not document anything. This usually happens when code is moved and its comment
is left behind.

A blank line between two JSDoc comments is allowed, so that a file can start
with an overview comment.

## Rule Details

```ts
// Bad
/** Buzz and flash the clue count. */
/** Check whether the clue type is allowed. */
function isClueTypeAvailable() {}
```

```ts
// Good
/** Check whether the clue type is allowed. */
function isClueTypeAvailable() {}
```

## Options

This rule is not configurable.

## Resources

- [How to use this rule](https://complete-ts.github.io/eslint-plugin-complete)
- [Rule source](https://github.com/complete-ts/complete/blob/main/packages/eslint-plugin-complete/src/rules/no-consecutive-jsdoc.ts)
- [Test source](https://github.com/complete-ts/complete/blob/main/packages/eslint-plugin-complete/tests/rules/no-consecutive-jsdoc.test.ts)
