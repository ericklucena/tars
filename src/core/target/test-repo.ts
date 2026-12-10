// Helpers for tests that need real git repositories. Importing this file isolates git from the
// developer's own configuration for the whole test process.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const home = realpathSync(mkdtempSync(join(tmpdir(), "tars-githome-")));
writeFileSync(join(home, "gitconfig"), "");
for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "XDG_CONFIG_HOME"]) {
  delete process.env[name];
}
Object.assign(process.env, {
  HOME: home,
  GIT_CONFIG_GLOBAL: join(home, "gitconfig"),
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
  GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z",
  GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z",
});

export function tempDir(prefix = "tars-repo-"): string {
  return realpathSync(mkdtempSync(join(tmpdir(), prefix)));
}

export function sh(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

/** A new repository with `branch` as its first branch and no commits. */
export function makeRepo(branch = "main"): string {
  const dir = tempDir();
  sh(dir, "init", "-q", "-b", branch);
  return dir;
}

export function put(dir: string, path: string, content: string | Uint8Array): void {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), content);
}

/** Stages everything and commits; returns the commit hash. */
export function commitAll(dir: string, message: string): string {
  sh(dir, "add", "-A");
  sh(dir, "commit", "-q", "--allow-empty", "-m", message);
  return sh(dir, "rev-parse", "HEAD");
}
