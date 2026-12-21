import { mapAsync } from "complete-common";
import {
  copyFileOrDirectory,
  deleteFileOrDirectory,
  getFilePathsInDirectory,
  getMonorepoPackageNames,
  isDirectory,
  isFile,
  readFile,
  writeFile,
} from "complete-node";
import path from "node:path";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(PACKAGE_ROOT, "..", "..");

// Get rid of all previous build output.
const docsDir = path.join(PACKAGE_ROOT, "src", "content", "docs");
await deleteFileOrDirectory(docsDir);

const srcHomepagePath = path.join(PACKAGE_ROOT, "homepage.mdx");
const dstHomepagePath = path.join(docsDir, "index.mdx");
await copyFileOrDirectory(srcHomepagePath, dstHomepagePath);

const srcOverviewPath = path.join(PACKAGE_ROOT, "overview.md");
const dstOverviewPath = path.join(docsDir, "overview.md");
await stageMarkdownFile(srcOverviewPath, dstOverviewPath);

const monorepoPackageNames = await getMonorepoPackageNames(REPO_ROOT);
await mapAsync(monorepoPackageNames, async (packageName) => {
  const packagePath = path.join(REPO_ROOT, "packages", packageName);

  // TypeDoc generates the pages of these packages.
  const typeDocConfigPath = path.join(packagePath, "typedoc.config.mjs");
  const usesTypeDoc = await isFile(typeDocConfigPath);
  if (usesTypeDoc) {
    return;
  }

  const websiteRootPath = path.join(packagePath, "website-root.md");
  const websiteRootExists = await isFile(websiteRootPath);
  if (websiteRootExists) {
    const dstPath = path.join(docsDir, `${packageName}.md`);
    await stageMarkdownFile(websiteRootPath, dstPath);
  }

  const srcDocsPath = path.join(packagePath, "docs");
  const docsExists = await isDirectory(srcDocsPath);
  if (!docsExists) {
    return;
  }

  const dstPath = path.join(docsDir, packageName);
  await copyFileOrDirectory(srcDocsPath, dstPath);
  await deleteFileOrDirectory(path.join(dstPath, "template.md"));
  await prepareMarkdownDirectory(dstPath);
});

async function prepareMarkdownDirectory(directoryPath: string) {
  const filePaths = await getFilePathsInDirectory(directoryPath, {
    filter: "files",
    recursive: true,
  });
  const markdownFilePaths = filePaths.filter((filePath) =>
    filePath.endsWith(".md"),
  );
  await mapAsync(markdownFilePaths, async (filePath) => {
    await addStarlightFrontmatter(filePath);
  });

  const categoryFilePaths = filePaths.filter((filePath) =>
    filePath.endsWith("_category_.yml"),
  );
  await mapAsync(categoryFilePaths, async (filePath) => {
    await deleteFileOrDirectory(filePath);
  });
}

async function stageMarkdownFile(srcPath: string, dstPath: string) {
  await copyFileOrDirectory(srcPath, dstPath);
  await addStarlightFrontmatter(dstPath);
}

async function addStarlightFrontmatter(filePath: string) {
  const markdown = await readFile(filePath);
  const [heading, ...bodyLines] = markdown.split("\n");
  if (heading === undefined || !heading.startsWith("# ")) {
    throw new Error(
      `Markdown file does not start with a level-one heading: ${filePath}`,
    );
  }

  const rawTitle = heading.slice(2);
  const title =
    rawTitle.startsWith("`") && rawTitle.endsWith("`")
      ? rawTitle.slice(1, -1)
      : rawTitle;
  const body = bodyLines.join("\n");
  const stagedMarkdown = `---\ntitle: ${JSON.stringify(title)}\n---\n${body}`;
  await writeFile(filePath, stagedMarkdown);
}
