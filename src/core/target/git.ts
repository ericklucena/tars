import { execFile } from "node:child_process";

/** The empty tree: what the first commit, and a repository with no commits, is compared with. */
export const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

export class GitMissingError extends Error {}

export class GitError extends Error {
  readonly status: number | null;
  readonly stderr: string;
  constructor(message: string, status: number | null, stderr: string) {
    super(message);
    this.status = status;
    this.stderr = stderr;
  }
}

/**
 * Runs git without a shell. Fixed options keep the output the same on every machine: no pager,
 * no colour, no quoting of non-ASCII names, no index refresh. `okCodes` lists exit codes that
 * are results, not failures (`git diff --no-index` exits 1 when the files differ).
 */
export function git(
  cwd: string,
  args: string[],
  opts: { okCodes?: number[] } = {},
): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "git",
      ["--no-pager", "-c", "core.quotePath=false", "-c", "color.ui=never", ...args],
      {
        cwd,
        encoding: "utf8",
        maxBuffer: 512 * 1024 * 1024,
        env: { ...process.env, GIT_PAGER: "cat", LC_ALL: "C", GIT_OPTIONAL_LOCKS: "0" },
      },
      (error, stdout, stderr) => {
        if (!error) return resolve(stdout);
        const code = (error as NodeJS.ErrnoException).code;
        if (code === "ENOENT") return reject(new GitMissingError("git not found"));
        const status = typeof code === "number" ? code : null;
        if (status !== null && opts.okCodes?.includes(status)) return resolve(stdout);
        const first = stderr.trim().split("\n")[0] ?? "";
        reject(new GitError(`git ${args[0]} failed: ${first}`, status, stderr));
      },
    );
  });
}

/** Like `git`, but a failing exit gives `undefined`. A missing git still throws. */
export async function gitTry(cwd: string, args: string[]): Promise<string | undefined> {
  try {
    return await git(cwd, args);
  } catch (e) {
    if (e instanceof GitError) return undefined;
    throw e;
  }
}
