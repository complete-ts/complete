import { getInputString, promptLog } from "../../prompt.js";

export async function getAuthorName(
  gitHubUsername: string | undefined,
): Promise<string> {
  return gitHubUsername ?? (await getNewAuthorName());
}

async function getNewAuthorName(): Promise<string> {
  promptLog(
    "The author name was not found from the GitHub CLI configuration file.",
  );
  return await getInputString("Enter the author of the project:");
}
