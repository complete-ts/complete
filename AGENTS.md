# `complete` Agent Instructions

- This is an open source Git repository for TypeScript-related tooling.
- If you create or modify a JavaScript/TypeScript file:
  - Use the `mapAsync` helper function instead of `Promise.all`.
  - Run `bunx --bun eslint --fix foo.ts` at the root of the project (not the
    root of the repository) to automatically fix errors.
  - Run `bunx --bun prettier --write foo.ts` at the root of the repository to
    ensure it is formatted.
  - Run `bun run lint` at the root of the project (not the repository) to ensure
    it passes all checks.
- Only write code with normal ASCII characters. Never use emojis in your code.
- Never put pointless comments in your code. You should be writing easy to read
  code, making comments superfluous.
- Always stay on the latest version of every dependency. When an update breaks
  something, fix the code or the config so that it works with the new version.
  Never pin or lock a dependency to an older version (for example, with
  `package-metadata.json`) unless there is a good reason, such as an upstream
  package that does not support the new version yet. Record that reason in the
  `lock-reason` field. Never pin a dependency just to make a failure go away.
- Once your changes pass all checks, commit and push them automatically, without
  asking first.
- After pushing a commit, post a link to that commit on GitHub.
- When making a new lint rule for "eslint-plugin-complete", use the "bun run
  create-rule" script.
- Publish a package only with the release script, from the root of the
  repository: `bun run publish <package name> <version bump>` (for example,
  `bun run publish eslint-plugin-complete patch`).
  - Never run `npm publish`. It publishes `catalog:` and `workspace:`
    dependencies as they are, and then nobody can install the package. The
    script uses `bun publish`, which replaces them with real versions.
  - If the script fails, do not finish the release by hand. Fix the cause (for
    example, an expired npm token in `NPM_CONFIG_TOKEN`), and then run the
    script again. A skipped version number is fine.
  - After a release, check the published dependencies with
    `npm view <package name>@<version> dependencies`. They must not contain
    `catalog:` or `workspace:`. A new version can take a few minutes to appear.
  - A package pins the exact versions of the packages in this repository that it
    depends on. Thus, to ship a fix to their users, also publish each package
    that depends on the fixed one. For example, after a fix to
    `eslint-plugin-complete`, publish `eslint-config-complete` and then
    `complete-lint`.
