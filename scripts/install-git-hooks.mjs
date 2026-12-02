#!/usr/bin/env node
// Installs the git hooks of lefthook.yml. Run by `pnpm install` through the `prepare` script.
// Does nothing where there is no checkout to hook: the CI, and installs from a copy without .git.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
if (!process.env.CI && existsSync(join(root, ".git"))) {
  const result = spawnSync("pnpm", ["exec", "lefthook", "install"], { cwd: root, stdio: "inherit" });
  process.exit(result.status ?? 1);
}
