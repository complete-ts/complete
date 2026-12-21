import chalk from "chalk";
import {
  assertArrayString,
  assertObject,
  filterMapAsync,
  mapAsync,
} from "complete-common";
import {
  $q,
  copyFileOrDirectory,
  exists,
  getFilePathsInDirectory,
  getJSONC,
  getPackageManagerInstallArgs,
  makeDirectory,
  PackageManager,
  readFile,
  updatePackageJSONDependencies,
  writeFile,
} from "complete-node";
import path from "node:path";
import {
  ACTION_YML,
  ACTION_YML_TEMPLATE_PATH,
  TEMPLATE_FILE_RENAMES,
  TEMPLATES_DYNAMIC_DIR,
  TEMPLATES_STATIC_DIR,
} from "../../constants.js";
import { initGitRepository } from "../../git.js";
import {
  PACKAGE_METADATA_JSON,
  writePackageMetadataDependencyLocks,
} from "../../packageMetadata.js";
import { promptError, promptLog, promptSpinnerStart } from "../../prompt.js";
import { LOCKED_DEPENDENCIES } from "./lockedDependencies.js";

export async function createProject(
  projectName: string,
  authorName: string,
  projectPath: string,
  shouldCreateNewDir: boolean,
  gitRemoteURL: string | undefined,
  skipInstall: boolean,
): Promise<void> {
  if (shouldCreateNewDir) {
    await makeDirectory(projectPath);
  }

  const packageJSONExists = await exists(
    path.join(projectPath, "package.json"),
  );

  await copyStaticFiles(projectPath);
  await copyDynamicFiles(projectName, authorName, projectPath);
  await createBunConfig(projectPath);
  await createPackageMetadataJSON(projectPath);

  // There are no package manager lock files yet, so we have to pass "false" to this function.
  const updated = await updatePackageJSONDependencies(projectPath, false, true);

  // An existing "package.json" file might already be up to date, but the template versions must
  // always be replaced.
  if (!updated && !packageJSONExists) {
    promptError(
      'Failed to update the dependencies in the "package.json" file.',
    );
  }

  await installNodeModules(projectPath, skipInstall);
  await updateCSpellConfigForAuthorName(authorName, projectPath);
  await formatFiles(projectPath);

  // Only make the initial commit once all of the files have been copied and formatted.
  await initGitRepository(projectPath, gitRemoteURL);

  promptLog(`Successfully created project: ${chalk.green(projectName)}`);
}

/** Copy static files, like "eslint.config.mjs", "tsconfig.json", etc. */
async function copyStaticFiles(projectPath: string) {
  const templateFilePaths = await getFilePathsInDirectory(
    TEMPLATES_STATIC_DIR,
    "files",
    true,
  );

  await mapAsync(templateFilePaths, async (templateFilePath) => {
    const relativeTemplateFilePath = path.relative(
      TEMPLATES_STATIC_DIR,
      templateFilePath,
    );
    const templateFileName = path.basename(relativeTemplateFilePath);
    const projectFileName =
      TEMPLATE_FILE_RENAMES.get(templateFileName) ?? templateFileName;
    const projectFilePath = path.join(
      projectPath,
      path.dirname(relativeTemplateFilePath),
      projectFileName,
    );

    const projectFileExists = await exists(projectFilePath);
    if (projectFileExists) {
      return;
    }

    await makeDirectory(path.dirname(projectFilePath));
    await copyFileOrDirectory(templateFilePath, projectFilePath);
  });
}

/** Copy files that need to have text replaced inside of them. */
async function copyDynamicFiles(
  projectName: string,
  authorName: string,
  projectPath: string,
) {
  // `.github/actions/setup/action.yml`
  {
    const template = await readFile(ACTION_YML_TEMPLATE_PATH);
    const destinationPath = path.join(
      projectPath,
      ".github",
      "actions",
      "setup",
      ACTION_YML,
    );
    await writeNewFile(destinationPath, template);
  }

  // `.gitignore`
  {
    const templatePath = path.join(
      TEMPLATES_DYNAMIC_DIR,
      "_gitignore", // Not named ".gitignore" to prevent npm from deleting it.
    );
    const template = await readFile(templatePath);

    // Prepend a header with the project name.
    const separatorLine = `# ${"-".repeat(projectName.length)}\n`;
    const gitIgnoreHeader = `${separatorLine}# ${projectName}\n${separatorLine}\n`;
    const nodeGitIgnorePath = path.join(
      TEMPLATES_DYNAMIC_DIR,
      "Node.gitignore",
    );
    const nodeGitIgnore = await readFile(nodeGitIgnorePath);

    // eslint-disable-next-line prefer-template
    const gitignore = gitIgnoreHeader + template + "\n" + nodeGitIgnore;

    const destinationPath = path.join(projectPath, ".gitignore");
    await writeNewFile(destinationPath, gitignore);
  }

  // `package.json`
  {
    const templatePath = path.join(TEMPLATES_DYNAMIC_DIR, "package.json");
    const template = await readFile(templatePath);

    const packageJSONText = template
      .replaceAll("project-name", projectName)
      .replaceAll("author-name", authorName);
    const packageJSON: unknown = JSON.parse(packageJSONText);
    assertObject(packageJSON, 'The "package.json" template was not an object.');
    const { devDependencies } = packageJSON;
    assertObject(
      devDependencies,
      'The "devDependencies" in the "package.json" template was not an object.',
    );
    for (const { name, version } of LOCKED_DEPENDENCIES) {
      devDependencies[name] = version;
    }

    const destinationPath = path.join(projectPath, "package.json");
    await writeNewFile(
      destinationPath,
      `${JSON.stringify(packageJSON, undefined, 2)}\n`,
    );
  }

  // `README.md`
  {
    const templatePath = path.join(TEMPLATES_DYNAMIC_DIR, "README.md");
    const template = await readFile(templatePath);

    // "PROJECT-NAME" must be hyphenated, as using an underscore will break Prettier for some
    // reason.
    const readmeMD = template.replaceAll("PROJECT-NAME", projectName);
    const destinationPath = path.join(projectPath, "README.md");
    await writeNewFile(destinationPath, readmeMD);
  }
}

async function createBunConfig(projectPath: string) {
  const bunfig = "[install]\nexact = true\n";
  const bunfigPath = path.join(projectPath, "bunfig.toml");
  await writeNewFile(bunfigPath, bunfig);
}

async function createPackageMetadataJSON(projectPath: string) {
  if (LOCKED_DEPENDENCIES.length === 0) {
    return;
  }

  const packageMetadataPath = path.join(projectPath, PACKAGE_METADATA_JSON);
  const packageMetadataExists = await exists(packageMetadataPath);
  if (packageMetadataExists) {
    return;
  }

  await writePackageMetadataDependencyLocks(
    projectPath,
    "devDependencies",
    LOCKED_DEPENDENCIES,
  );
}

/** Writes the file only if nothing exists at the path, so that existing user files are kept. */
async function writeNewFile(filePath: string, contents: string) {
  const fileExists = await exists(filePath);
  if (fileExists) {
    return;
  }

  await makeDirectory(path.dirname(filePath));
  await writeFile(filePath, contents);
}

async function installNodeModules(projectPath: string, skipInstall: boolean) {
  if (skipInstall) {
    return;
  }

  const installArgs = getPackageManagerInstallArgs(PackageManager.bun);
  const s = promptSpinnerStart(
    `Installing the project dependencies with "${installArgs.join(" ")}". (This can take a long time.)`,
  );

  try {
    const $$q = $q({ cwd: projectPath });
    await $$q`${installArgs}`;
    s.stop("Installed.");
  } catch {
    s.stop("Failed to install.");
    promptError("Exiting.");
  }
}

async function formatFiles(projectPath: string) {
  const $$q = $q({ cwd: projectPath });

  // Execa does not work properly with Bun in this context. Invoking `bunx` directly fixes the
  // problem.
  await $$q`bunx prettier --write .`;
}

async function updateCSpellConfigForAuthorName(
  authorName: string,
  projectPath: string,
) {
  // Remove the numbers from the author name, if any.
  const words = authorName.split(/\P{Letter}+/v).filter(Boolean);
  if (words.length === 0) {
    return;
  }

  const invalidWords = await filterMapAsync(words, async (word) => {
    const $$q = $q({
      cwd: projectPath,
      input: word,
      reject: false,
    });
    const { exitCode } = await $$q`cspell stdin`;
    return exitCode === 0 ? undefined : word;
  });
  if (invalidWords.length === 0) {
    return;
  }

  await addWordsToCSpellConfig(invalidWords, projectPath);
}

async function addWordsToCSpellConfig(
  newWords: readonly string[],
  projectPath: string,
) {
  const cSpellConfigPath = path.join(projectPath, "cspell.config.jsonc");

  const config = await getJSONC(cSpellConfigPath);
  assertObject(
    config,
    'Failed to parse the "cspell.config.jsonc" file as an object.',
  );

  const { words } = config;
  assertArrayString(
    words,
    'Failed to parse the "words" array in the "cspell.config.jsonc" file.',
  );

  config["words"] = [...words, ...newWords];
  const newFileContents = JSON.stringify(config, undefined, 2);
  await writeFile(cSpellConfigPath, newFileContents);
}
