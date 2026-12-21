import chalk from "chalk";
import { Command, Option } from "clipanion";
import { ReadonlySet } from "complete-common";
import {
  diff,
  fatalError,
  getFilePathsInDirectory,
  isFile,
  readFile,
} from "complete-node";
import path from "node:path";
import { CWD, TEMPLATES_STATIC_DIR } from "../constants.js";
import { getProjectFilePath } from "../templates.js";
import { getTruncatedText } from "./check/getTruncatedText.js";

const URL_PREFIX =
  "https://raw.githubusercontent.com/complete-ts/complete/main/packages/complete-cli/file-templates";

export class CheckCommand extends Command {
  static override paths = [["check"], ["c"]];

  static override usage = Command.Usage({
    description:
      "Checks the current project for out-of-date files that came from the initial bootstrap.",
  });

  ignore = Option.String("-i,--ignore", {
    description: "Comma separated list of file names to ignore.",
  });

  verbose = Option.Boolean("-v,--verbose", false, {
    description: "Enable verbose output.",
  });

  async execute(): Promise<void> {
    const ignore = this.ignore ?? "";
    const ignoreFileNames = ignore.split(",");
    const ignoreFileNamesSet = new ReadonlySet(ignoreFileNames);

    const staticTemplatesValid = await checkTemplateDirectory(
      TEMPLATES_STATIC_DIR,
      ignoreFileNamesSet,
      this.verbose,
    );

    if (!staticTemplatesValid) {
      fatalError("The check command failed.");
    }
  }
}

/** @returns Whether the directory was valid. */
async function checkTemplateDirectory(
  templateDirectory: string,
  ignoreFileNamesSet: ReadonlySet<string>,
  verbose: boolean,
): Promise<boolean> {
  let allValid = true;

  const templateFilePaths = await getFilePathsInDirectory(templateDirectory, {
    filter: "files",
    recursive: true,
  });

  // We check the files sequentially and in sorted order so that the output is deterministic.
  for (const templateFilePath of templateFilePaths.toSorted()) {
    const originalFileName = path.basename(templateFilePath);
    if (originalFileName === "main.ts") {
      continue;
    }

    const projectFilePath = getProjectFilePath(
      templateDirectory,
      templateFilePath,
      CWD,
    );

    const projectFileName = path.basename(projectFilePath);
    if (ignoreFileNamesSet.has(projectFileName)) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop
    const fileValid = await compareTextFiles(
      projectFilePath,
      templateFilePath,
      verbose,
    );
    if (!fileValid) {
      allValid = false;
    }
  }

  return allValid;
}

/** @returns Whether the project file is valid in reference to the template file. */
async function compareTextFiles(
  projectFilePath: string,
  templateFilePath: string,
  verbose: boolean,
): Promise<boolean> {
  const fileExists = await isFile(projectFilePath);
  if (!fileExists) {
    console.log(`Failed to find the following file: ${projectFilePath}`);
    printTemplateLocation(templateFilePath);

    return false;
  }

  const projectFileObject = await getTruncatedFileText(
    projectFilePath,
    new Set(),
    new Set(),
  );

  const templateFileObject = await getTruncatedFileText(
    templateFilePath,
    projectFileObject.ignoreLines,
    projectFileObject.linesBeforeIgnore,
  );

  if (projectFileObject.text === templateFileObject.text) {
    return true;
  }

  console.log(
    `The contents of the following file do not match: ${chalk.red(
      projectFilePath,
    )}`,
  );
  printTemplateLocation(templateFilePath);

  if (verbose) {
    const originalTemplateFile = await readFile(templateFilePath);
    const originalProjectFile = await readFile(projectFilePath);

    console.log("--- Original template file: ---\n");
    console.log(originalTemplateFile);
    console.log();
    console.log("--- Original project file: ---\n");
    console.log(originalProjectFile);
    console.log();
    console.log("--- Parsed template file: ---\n");
    console.log(templateFileObject.text);
    console.log();
    console.log("--- Parsed project file: ---\n");
    console.log(projectFileObject.text);
    console.log();
  }

  diff(projectFileObject.text, templateFileObject.text);

  return false;
}

async function getTruncatedFileText(
  filePath: string,
  ignoreLines: ReadonlySet<string>,
  linesBeforeIgnore: ReadonlySet<string>,
) {
  const fileName = path.basename(filePath);
  const fileContents = await readFile(filePath);

  return getTruncatedText(
    fileName,
    fileContents,
    ignoreLines,
    linesBeforeIgnore,
  );
}

function printTemplateLocation(templateFilePath: string) {
  const unixPath = templateFilePath.split(path.sep).join(path.posix.sep);
  const fileTemplatesSegment = "/file-templates/";
  const segmentIndex = unixPath.indexOf(fileTemplatesSegment);
  if (segmentIndex === -1) {
    fatalError(`Failed to parse the template file path: ${templateFilePath}`);
  }
  const urlSuffix = unixPath.slice(segmentIndex + fileTemplatesSegment.length);

  console.log(
    `You can find the template at: ${chalk.green(
      `${URL_PREFIX}/${urlSuffix}`,
    )}\n`,
  );
}
