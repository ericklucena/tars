import { gitTry } from "./git.ts";

const NAMES = ["main", "master"];

/**
 * The branch a change is compared with, or undefined. The first that exists: the remote's
 * default branch, then `<remote>/main` and `<remote>/master`, then local `main` and `master`.
 * `<remote>` is `origin`, or the only remote. Nothing is fetched.
 */
export async function defaultBase(cwd: string): Promise<string | undefined> {
  const exists = async (ref: string): Promise<boolean> =>
    (await gitTry(cwd, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`])) !== undefined;
  const remotes = ((await gitTry(cwd, ["remote"])) ?? "").split("\n").filter(Boolean);
  const remote = remotes.includes("origin")
    ? "origin"
    : remotes.length === 1
      ? remotes[0]
      : undefined;
  if (remote !== undefined) {
    const head = (
      await gitTry(cwd, ["symbolic-ref", "--quiet", "--short", `refs/remotes/${remote}/HEAD`])
    )?.trim();
    if (head && (await exists(`refs/remotes/${head}`))) return head;
    for (const name of NAMES) {
      if (await exists(`refs/remotes/${remote}/${name}`)) return `${remote}/${name}`;
    }
  }
  for (const name of NAMES) if (await exists(`refs/heads/${name}`)) return name;
  return undefined;
}
