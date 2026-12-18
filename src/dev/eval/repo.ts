import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import type { EvalCase } from "./case.ts";
import { placeTicket } from "./ticket-fixture.ts";

const run = promisify(execFile);

const FIXED = "2026-01-01T00:00:00Z";

/** Git run in `cwd`, cut off from the developer's configuration, with a fixed identity and date. */
export async function git(cwd: string, home: string, ...args: string[]): Promise<string> {
  const { stdout } = await run("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      HOME: home,
      GIT_CONFIG_GLOBAL: join(home, "gitconfig"),
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Eval",
      GIT_AUTHOR_EMAIL: "eval@example.com",
      GIT_COMMITTER_NAME: "Eval",
      GIT_COMMITTER_EMAIL: "eval@example.com",
      GIT_AUTHOR_DATE: FIXED,
      GIT_COMMITTER_DATE: FIXED,
    },
  });
  return stdout.trim();
}

/**
 * Copies the files git would keep in `base` (tracked, or untracked and not ignored), so build
 * output an IDE leaves in a fixture (such as `target/`) never reaches a case repository.
 */
export async function copyBase(base: string, dir: string): Promise<void> {
  const { stdout } = await run("git", ["ls-files", "-z", "-co", "--exclude-standard"], {
    cwd: base,
    encoding: "utf8",
  });
  for (const path of stdout.split("\0").filter((p) => p !== "")) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await cp(join(base, path), join(dir, path));
  }
}

/**
 * Builds a git repository for a case in a new temporary folder (or `dest`, which must be empty):
 * the base `<reposDir>/<repo>` (the files git would keep there) committed on `main`, then branch `<name>` with the case's `files/`
 * copied over it and its `deleted` paths removed, committed with the case's description. Same
 * inputs give the same commit hashes. With a ticket record it is placed under `.tars/tickets/` and
 * its path returned. The caller removes the folder.
 */
export async function buildCaseRepo(
  c: Pick<EvalCase, "repo" | "name" | "description" | "deleted" | "ticket">,
  opts: { reposDir: string; casesDir: string; dest?: string },
): Promise<{ dir: string; branch: string; ticketFile: string | null }> {
  const dir = await realpath(opts.dest ?? (await mkdtemp(join(tmpdir(), "tars-eval-"))));
  const home = await mkdtemp(join(tmpdir(), "tars-evalhome-"));
  try {
    await writeFile(join(home, "gitconfig"), "");
    const g = (...args: string[]) => git(dir, home, ...args);
    await copyBase(join(opts.reposDir, c.repo), dir);
    await g("init", "-q", "-b", "main");
    await g("add", "-A");
    await g("commit", "-q", "-m", `Base of ${c.repo}`);
    await g("switch", "-q", "-c", c.name);
    await cp(join(opts.casesDir, c.repo, c.name, "files"), dir, { recursive: true });
    for (const path of c.deleted) await rm(join(dir, path), { force: true });
    await g("add", "-A");
    await g("commit", "-q", "--allow-empty", "-m", c.description);
    const ticketFile = c.ticket ? await placeTicket(dir, c.ticket) : null;
    return { dir, branch: c.name, ticketFile };
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}
