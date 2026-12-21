import type {
  InvalidTestCase,
  ValidTestCase,
} from "@typescript-eslint/rule-tester";
import type { MessageIds, Options } from "../../src/rules/prefer-plusplus.js";
import { preferPlusplus } from "../../src/rules/prefer-plusplus.js";
import { ruleTester } from "../utils.js";

const valid: Array<ValidTestCase<Options>> = [];
const invalid: Array<InvalidTestCase<MessageIds, Options>> = [];

valid.push({
  name: "Normal plus plus",
  code: `
declare let i: number;
i++;
  `,
});

valid.push({
  name: "Normal minus minus",
  code: `
declare let i: number;
i--;
  `,
});

valid.push({
  name: "Normal plus equals 2",
  code: `
declare let i: number;
i += 2;
  `,
});

valid.push({
  name: "Normal minus equals 2",
  code: `
declare let i: number;
i -= 2;
  `,
});

invalid.push({
  name: "Normal plus equals 1",
  code: `
declare let i: number;
i += 1;
  `,
  errors: [{ messageId: "plusPlus" }],
  output: `
declare let i: number;
i++;
  `,
});

invalid.push({
  name: "Normal minus equals 1",
  code: `
declare let i: number;
i -= 1;
  `,
  errors: [{ messageId: "minusMinus" }],
  output: `
declare let i: number;
i--;
  `,
});

valid.push({
  name: "String plus equals 1",
  code: `
declare let str: string;
str += 1;
  `,
});

valid.push({
  name: "Number or string plus equals 1",
  code: `
declare let foo: number | string;
foo += 1;
  `,
});

invalid.push({
  name: "Generic number plus equals 1",
  code: `
function foo<T extends number>(i: T) {
  i += 1;
}
  `,
  errors: [{ messageId: "plusPlus" }],
  output: `
function foo<T extends number>(i: T) {
  i++;
}
  `,
});

invalid.push({
  name: "Number enum minus equals 1",
  code: `
enum Foo {
  Bar = 1,
}
declare let foo: Foo;
foo -= 1;
  `,
  errors: [{ messageId: "minusMinus" }],
  output: `
enum Foo {
  Bar = 1,
}
declare let foo: Foo;
foo--;
  `,
});

ruleTester.run("prefer-plusplus", preferPlusplus, {
  valid,
  invalid,
});
