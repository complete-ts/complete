import { ReadonlyMap } from "complete-common";
import { PackageManager } from "complete-node";
import os from "node:os";
import path from "node:path";
import packageJSON from "../package.json" with { type: "json" };

export const CWD = process.cwd();
export const CURRENT_DIRECTORY_NAME = path.basename(CWD);

export const HOME_DIR = os.homedir();

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const { name, version } = packageJSON;

export const PROJECT_NAME = name;
export const PROJECT_VERSION = version;

export const DEFAULT_PACKAGE_MANAGER = PackageManager.bun;

const TEMPLATES_DIR = path.join(PACKAGE_ROOT, "file-templates");
export const TEMPLATES_STATIC_DIR = path.join(TEMPLATES_DIR, "static");
export const TEMPLATES_DYNAMIC_DIR = path.join(TEMPLATES_DIR, "dynamic");

/**
 * Some template files cannot be stored with their real names. A ".gitattributes" file would not be
 * committed to Git and a "cspell.config.jsonc" file would break local spell checking.
 */
export const TEMPLATE_FILE_RENAMES = new ReadonlyMap([
  ["_gitattributes", ".gitattributes"],
  ["_cspell.config.jsonc", "cspell.config.jsonc"],
]);

export const ACTION_YML = "action.yml";
export const ACTION_YML_TEMPLATE_PATH = path.join(
  TEMPLATES_DYNAMIC_DIR,
  ".github",
  "actions",
  "setup",
  ACTION_YML,
);
