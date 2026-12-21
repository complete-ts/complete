import { Command } from "clipanion";
import { updatePackageJSONDependencies } from "complete-node";
import { CWD, DEFAULT_PACKAGE_MANAGER } from "../constants.js";

export class UpdateCommand extends Command {
  static override paths = [["update"], ["u"]];

  static override usage = Command.Usage({
    description:
      'Invokes "npm-check-updates" to update the dependencies inside of the "package.json" file and then installs them.',
  });

  async execute(): Promise<void> {
    const hasNewDependencies = await updatePackageJSONDependencies(CWD, {
      defaultPackageManager: DEFAULT_PACKAGE_MANAGER,
    });
    const msg = hasNewDependencies
      ? "Successfully installed new dependencies."
      : "There were no new dependency updates.";
    console.log(msg);
  }
}
