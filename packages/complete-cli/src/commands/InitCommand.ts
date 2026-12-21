import { Command, Option } from "clipanion";
import { getGitHubUsername, promptGitHubRepoOrGitRemoteURL } from "../git.js";
import {
  getInputString,
  promptEnd,
  promptLog,
  promptStart,
} from "../prompt.js";
import { checkIfProjectPathExists } from "./init/checkIfProjectPathExists.js";
import { createProject } from "./init/createProject.js";
import { getProjectPath } from "./init/getProjectPath.js";
import { vsCodeInit } from "./init/vsCodeInit.js";

export class InitCommand extends Command {
  static override paths = [["init"], ["i"]];

  static override usage = Command.Usage({
    description: "Initialize a new TypeScript project.",
  });

  // The first positional argument.
  name = Option.String({ required: false });

  yes = Option.Boolean("-y,--yes", false, {
    description:
      'Answer yes to every dialog option, similar to how "npm init --yes" works.',
  });

  useCurrentDirectory = Option.Boolean("--use-current-directory", false, {
    description:
      "Use the current directory as the root for the project. (The project name defaults to the name of the directory.)",
  });

  customDirectory = Option.String("--custom-directory", {
    description:
      'Initialize the project in the specified directory (instead of in a new subdirectory of the current working directory based on the name). The project name defaults to the name of the directory. Cannot be combined with "--use-current-directory".',
  });

  vsCode = Option.Boolean("--vscode", false, {
    description: "Open the project in Visual Studio Code after initialization.",
  });

  skipGit = Option.Boolean("--skip-git", false, {
    description: "Do not initialize Git.",
  });

  skipInstall = Option.Boolean("--skip-install", false, {
    description:
      "Do not automatically install the dependencies after initializing the project.",
  });

  forceName = Option.Boolean("-f,--force-name", false, {
    description: "Allow project names that are normally illegal.",
  });

  async execute(): Promise<void> {
    promptStart();

    // Prompt the end-user for some information (and validate it as we go).
    const { projectName, projectPath, shouldCreateNewDir } =
      await getProjectPath(
        this.name,
        this.useCurrentDirectory,
        this.customDirectory,
        this.yes,
        this.forceName,
      );
    await checkIfProjectPathExists(projectPath, this.yes);

    const gitHubUsername = await getGitHubUsername();
    const authorName = gitHubUsername ?? (await getNewAuthorName());
    const gitRemoteURL = await promptGitHubRepoOrGitRemoteURL(
      projectName,
      gitHubUsername,
      this.yes,
      this.skipGit,
    );

    // Now that we have asked the user all of the questions we need, we can create the project.
    await createProject(
      projectName,
      authorName,
      projectPath,
      shouldCreateNewDir,
      gitRemoteURL,
      this.skipInstall,
    );

    await vsCodeInit(projectPath, this.vsCode, this.yes);

    promptEnd("Initialization completed.");
  }
}

async function getNewAuthorName(): Promise<string> {
  promptLog(
    "The author name was not found from the GitHub CLI configuration file.",
  );
  return await getInputString("Enter the author of the project:");
}
