import { Command, Option } from "clipanion";
import type { DependencyType } from "complete-node";
import {
  fatalError,
  getFilePath,
  getPackageJSON,
  isFile,
  packageJSONHasDependency,
} from "complete-node";
import path from "node:path";
import {
  PACKAGE_METADATA_JSON,
  writePackageMetadataDependencyLocks,
} from "../packageMetadata.js";

const DEPENDENCY_TYPES = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
] as const satisfies readonly DependencyType[];

export class MetadataCommand extends Command {
  static override paths = [["metadata"], ["m"]];

  static override usage = Command.Usage({
    description:
      'Creates a "package-metadata.json" file to document locked dependencies. (The "update" command will respect the contents of this file.)',
  });

  // The first positional argument.
  dependencyName = Option.String({ required: true });

  reason = Option.String({ required: false });

  async execute(): Promise<void> {
    const packageJSONPath = await getFilePath("package.json", undefined);
    const packageRoot = path.dirname(packageJSONPath);
    const dependencyType = await getDependencyType(
      packageJSONPath,
      this.dependencyName,
    );
    const packageMetadataExists = await isFile(
      path.join(packageRoot, PACKAGE_METADATA_JSON),
    );

    const packageMetadataPath = await writePackageMetadataDependencyLocks(
      packageRoot,
      dependencyType,
      [
        {
          name: this.dependencyName,
          reason: this.reason ?? "",
        },
      ],
    );

    const verb = packageMetadataExists ? "modified" : "created";
    console.log(`Successfully ${verb}: ${packageMetadataPath}`);
  }
}

async function getDependencyType(
  packageJSONPath: string,
  dependencyName: string,
): Promise<DependencyType> {
  const packageJSON = await getPackageJSON(packageJSONPath);

  for (const dependencyType of DEPENDENCY_TYPES) {
    // eslint-disable-next-line no-await-in-loop
    const hasDependency = await packageJSONHasDependency(
      packageJSON,
      dependencyName,
      dependencyType,
    );
    if (hasDependency) {
      return dependencyType;
    }
  }

  fatalError(
    `Failed to find "${dependencyName}" in the dependencies of: ${packageJSONPath}`,
  );
}
