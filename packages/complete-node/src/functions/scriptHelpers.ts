/**
 * Helper functions for creating TypeScript project scripts.
 *
 * @module
 */

/* eslint-disable perfectionist/sort-modules */

import {
  filterMapAsync,
  getElapsedSeconds,
  includesAny,
  isObject,
  mapAsync,
} from "complete-common";
import { ExecaError, ExecaSyncError } from "execa";
import { Listr } from "listr2";
import path from "node:path";
import { getPackageRoot } from "../internal.js";
import { $q } from "./execa.js";
import { deleteFileOrDirectory, isFile } from "./file.js";
import { getPackageJSON } from "./packageJSON.js";
import { readFile, writeFile } from "./readWrite.js";
import { isBunRuntime } from "./runtime.js";
import { getArgs } from "./utils.js";

export { sleep } from "complete-common";

/**
 * "--no-script" prevents Bun from running a "check" script from the "package.json" file instead.
 */
const TYPE_CHECK_COMMAND = isBunRuntime()
  ? "bun check --no-script"
  : "tsc --noEmit";

/**
 * The commands that the `lintCommands` helper function runs by default. These are the standard
 * tools that are listed in the documentation for `complete-lint`:
 * https://complete-ts.github.io/complete-lint#step-5---create-a-lint-script
 *
 * The code is type-checked with `bun check` when running in Bun and with `tsc` otherwise.
 *
 * This should match what is listed in the "complete-lint/website-root.md" file.
 */
export const DEFAULT_LINT_COMMANDS = [
  // Type-check the code.
  TYPE_CHECK_COMMAND,
  `${TYPE_CHECK_COMMAND} --project ./scripts/tsconfig.json`,

  // Use ESLint to lint the TypeScript code.
  "eslint",

  // Use Prettier to check formatting.
  // - "--log-level=warn" makes it only output errors.
  "prettier --log-level=warn --check .",

  // Use Knip to check for unused files, exports, and dependencies.
  // - "--treat-config-hints-as-errors" - Exit with non-zero code (1) if there are any configuration
  //   hints.
  "knip --treat-config-hints-as-errors",

  // Use CSpell to spell check every file.
  // - "--no-progress" and "--no-summary" make it only output errors.
  "cspell --no-progress --no-summary",

  // Check for unused words in the CSpell configuration file.
  "cspell-check-unused-words",

  // Check for template updates.
  "complete-cli check",
] as const;

/**
 * The type of the function passed to the `script` helper function. (And the related helper
 * functions.)
 *
 * @param packageRoot The full path to the directory where the closest "package.json" is located.
 */
export type ScriptCallback = (packageRoot: string) => Promise<void> | void;

/**
 * Removes the "dist" directory (if it exists), then runs the provided logic.
 *
 * For more information, see the documentation for the `script` helper function.
 */
export async function buildScript(
  importMetaDirname: string,
  func: ScriptCallback,
): Promise<void> {
  const buildFunc: ScriptCallback = async (packageRoot) => {
    await deleteFileOrDirectory("dist");
    await func(packageRoot);
  };

  await script(importMetaDirname, buildFunc, "built");
}

/** See the documentation for the `script` helper function. */
export async function lintScript(
  importMetaDirname: string,
  func: ScriptCallback,
): Promise<void> {
  await script(importMetaDirname, func, "linted");
}

/** See the documentation for the `script` helper function. */
export async function testScript(
  importMetaDirname: string,
  func: ScriptCallback,
): Promise<void> {
  await script(importMetaDirname, func, "tested");
}

/**
 * Helper function to create a script for a TypeScript project. You can pass any arbitrary logic you
 * want.
 *
 * This is intended to be used with the `$` function from either `execa` or `Bun` so that you can
 * make a TypeScript script in the style of a Bash script.
 *
 * (This function will work in both the Node.js and Bun runtimes.)
 *
 * Specifically, this helper function will:
 *
 * 1. Change the working directory to where the nearest "package.json" file is.
 * 2. Run the provided function.
 * 3. Print a success message with the total amount of seconds taken (if a verb was provided and
 *    there is not a quiet/silent flag).
 *
 * @param importMetaDirname The value of `import.meta.dirname` (so that this function can find the
 *                          package root).
 * @param func The function that contains the build logic for the particular script. This is passed
 *             the path to the package root. (See the `ScriptCallback` type.)
 * @param verb Optional. The verb for when the script completes. For example, "built".
 * @throws If the provided function fails.
 */
export async function script(
  importMetaDirname: string,
  func: ScriptCallback,
  verb?: string,
): Promise<void> {
  const args = getArgs();
  const quiet = includesAny(
    args,
    "quiet",
    "--quiet",
    "-q",
    "silent",
    "--silent",
    "-s",
  );
  const verbose = includesAny(args, "verbose", "--verbose", "-v");

  const packageRoot = await getPackageRoot(importMetaDirname);

  process.chdir(packageRoot);
  if (verbose) {
    console.log(
      `Changed the working directory to the package root at: ${packageRoot}`,
    );
  }

  const startTime = Date.now();

  // We use a try-catch block to remove the JavaScript stack trace for the purposes of emulating a
  // Bash script. (But we only want to remove it for shell commands.)
  try {
    await func(packageRoot);
  } catch (error) {
    if (
      error instanceof ExecaError
      || error instanceof ExecaSyncError
      || (isObject(error) && error.constructor.name === "ShellError")
    ) {
      console.error(
        `The following command exited with a code of ${error.exitCode}: ${error.command}`,
      );
      const exitCode = typeof error.exitCode === "number" ? error.exitCode : 1;
      process.exit(exitCode);
    }

    throw error;
  }

  if (quiet || verb === undefined) {
    return;
  }

  const packageName = path.basename(packageRoot);
  printSuccess(startTime, verb, packageName);
}

/**
 * The type given to the `lintCommands` helper function. Either a shell command or a tuple of a name
 * and a function that performs the check. (A function is used instead of a promise so that the
 * check does not start until `lintCommands` runs it.)
 */
export type LintCommand =
  string | readonly [name: string, task: () => Promise<unknown>];

/**
 * Helper function to run a series of concurrent lint commands. Nice console output will be shown
 * with the "listr2" library.
 *
 * @param importMetaDirname The value of `import.meta.dirname` (so that this function can find the
 *                          package root).
 * @param commands Optional. The commands or functions to run. Defaults to `DEFAULT_LINT_COMMANDS`.
 * @param quiet Optional. If true, will not print the time taken. Defaults to false.
 */
export async function lintCommands(
  importMetaDirname: string,
  commands: readonly LintCommand[] = DEFAULT_LINT_COMMANDS,
  quiet = false,
): Promise<void> {
  const startTime = Date.now();

  const packageRoot = await getPackageRoot(importMetaDirname);

  const textCommands = commands.filter(
    (command) => typeof command === "string",
  );
  const bunBinPaths = await getBunBinPaths(textCommands, packageRoot);

  const tasks = commands.map((command) => {
    // Handle normal commands.
    if (typeof command === "string") {
      return {
        task: async () => {
          const [cmd, ...args] = command.split(" ");
          if (cmd === undefined) {
            throw new Error(`Invalid command: ${command}`);
          }

          if (isBunRuntime()) {
            const jsPath = bunBinPaths.get(cmd);
            // Fall back to "bun run" for packages whose binary name differs from the package name
            // (e.g., "tsc" from the "typescript" package).
            const bunArgs =
              jsPath === undefined ? ["run", cmd, ...args] : [jsPath, ...args];
            return await $q("bun", bunArgs, { cwd: packageRoot });
          }

          return await $q(cmd, args, {
            preferLocal: true,
            cwd: packageRoot,
          });
        },
        title: command,
      };
    }

    const [title, task] = command;
    return {
      task,
      title,
    };
  });

  const listr = new Listr<unknown>(tasks, {
    collectErrors: true,
    concurrent: true,
    exitOnError: false,
    rendererOptions: {
      collapseErrors: false,
    },
  });

  await listr.run();

  if (listr.errors === null) {
    throw new Error("Failed to collect errors from lint commands.");
  }

  if (listr.errors.length > 0) {
    process.exit(1);
  }

  if (quiet) {
    return;
  }

  console.log();
  const packageName = path.basename(packageRoot);
  printSuccess(startTime, "linted", packageName);
}

/**
 * When using bun, execa cannot spawn binaries in the ".bin" directory on Linux. As a workaround,
 * read the "bin" field from each package's "package.json" and run the JavaScript entry point
 * directly with bun. Pre-resolve all paths upfront (in parallel, deduplicated by command name) so
 * each package.json is read at most once before concurrent task execution begins.
 */
async function getBunBinPaths(
  textCommands: readonly string[],
  packageRoot: string,
): Promise<ReadonlyMap<string, string>> {
  const bunBinPaths = new Map<string, string>();

  if (!isBunRuntime()) {
    return bunBinPaths;
  }

  const cmdNames = new Set<string>();
  for (const command of textCommands) {
    const cmd = command.split(" ", 1)[0];
    if (cmd !== undefined) {
      cmdNames.add(cmd);
    }
  }

  await mapAsync([...cmdNames], async (cmd) => {
    const packageJSONPath = path.join(
      packageRoot,
      "node_modules",
      cmd,
      "package.json",
    );
    const packageJSONExists = await isFile(packageJSONPath);
    if (!packageJSONExists) {
      return;
    }

    const packageJSON = await getPackageJSON(packageJSONPath);

    const binField = packageJSON["bin"];
    let binEntry: string | undefined;
    if (typeof binField === "string") {
      binEntry = binField;
    } else if (isObject(binField)) {
      const entry = binField[cmd];
      if (typeof entry === "string") {
        binEntry = entry;
      }
    }
    if (binEntry === undefined) {
      return;
    }

    const binPath = path.join(packageRoot, "node_modules", cmd, binEntry);
    bunBinPaths.set(cmd, binPath);
  });

  return bunBinPaths;
}

/**
 * Helper function to check that code generation is up to date, meant to be used in a lint script.
 * It runs the provided generation function and compares the contents of the generated files before
 * and after. If any of them changed, the original contents are restored and an error is thrown.
 *
 * @param filePaths The paths to the files that the generation function writes.
 * @param generate The function that regenerates the files.
 * @param fixCommand The command that the user should run to update the files. For example, "bun run
 *                   generate".
 * @throws If any of the generated files changed.
 */
export async function assertGeneratedFilesUnchanged(
  filePaths: readonly string[],
  generate: () => Promise<void>,
  fixCommand: string,
): Promise<void> {
  const oldFileContents = await mapAsync(
    filePaths,
    async (filePath) => await readFile(filePath),
  );

  await generate();

  const changedFiles = await filterMapAsync(filePaths, async (filePath, i) => {
    const oldContents = oldFileContents[i];
    const newContents = await readFile(filePath);
    if (oldContents === undefined || oldContents === newContents) {
      return undefined;
    }

    await writeFile(filePath, oldContents);
    return filePath;
  });

  if (changedFiles.length === 0) {
    return;
  }

  const fileList = changedFiles.map((filePath) => `- ${filePath}`).join("\n");
  throw new Error(
    `The following generated files are out of date:\n${fileList}\nRun: ${fixCommand}`,
  );
}

/**
 * Helper function to print a success message with the number of elapsed seconds.
 *
 * @param startTime The start time in milliseconds (as recorded by the `Date.now` method).
 * @param verb The verb to print. For example, "built".
 * @param noun The noun to print. For example, "foo".
 */
export function printSuccess(
  startTime: number,
  verb: string,
  noun: string,
): void {
  const elapsedSeconds = getElapsedSeconds(startTime);
  const secondsText = elapsedSeconds === 1 ? "second" : "seconds";
  console.log(
    `Successfully ${verb} ${noun} in ${elapsedSeconds} ${secondsText}.`,
  );
}

/**
 * Alias for "console.log".
 *
 * @allowEmptyVariadic
 */
export function echo(...args: readonly unknown[]): void {
  console.log(...args);
}

/** Alias for "process.exit". */
export function exit(code = 0): never {
  return process.exit(code);
}
