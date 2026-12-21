import path from "node:path";
import { TEMPLATE_FILE_RENAMES } from "./constants.js";

/**
 * Gets the path that a template file is written to inside of a project, applying any renames from
 * `TEMPLATE_FILE_RENAMES`.
 */
export function getProjectFilePath(
  templateDirectory: string,
  templateFilePath: string,
  projectRoot: string,
): string {
  const relativeTemplateFilePath = path.relative(
    templateDirectory,
    templateFilePath,
  );
  const templateFileName = path.basename(relativeTemplateFilePath);
  const projectFileName =
    TEMPLATE_FILE_RENAMES.get(templateFileName) ?? templateFileName;

  return path.join(
    projectRoot,
    path.dirname(relativeTemplateFilePath),
    projectFileName,
  );
}
