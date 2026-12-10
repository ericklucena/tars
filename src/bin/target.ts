import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { findProjectRoot } from "../core/config/load.ts";
import { GitError, GitMissingError } from "../core/target/git.ts";
import { resolveTarget, TargetError, type TargetKind, targetDiff } from "../core/target/resolve.ts";

function fail(message: string, code: number): number {
  process.stderr.write(`target: ${message}\n`);
  return code;
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const dashes = argv.indexOf("--");
  const paths = dashes < 0 ? [] : argv.slice(dashes + 1);
  let values: {
    project?: string;
    worktree?: boolean;
    branch?: boolean;
    range?: string;
    base?: string;
    diff?: boolean;
  };
  try {
    values = parseArgs({
      args: dashes < 0 ? argv : argv.slice(0, dashes),
      options: {
        project: { type: "string" },
        worktree: { type: "boolean" },
        branch: { type: "boolean" },
        range: { type: "string" },
        base: { type: "string" },
        diff: { type: "boolean" },
      },
      allowPositionals: false,
    }).values;
  } catch (e) {
    return fail((e as Error).message.split("\n")[0] as string, 2);
  }
  const kinds: TargetKind[] = [];
  if (values.worktree) kinds.push("worktree");
  if (values.branch) kinds.push("branch");
  if (values.range !== undefined) kinds.push("range");
  if (kinds.length > 1) return fail("choose one of --worktree, --branch, --range", 2);
  if (values.base !== undefined && (kinds[0] === "worktree" || kinds[0] === "range")) {
    return fail("--base cannot be used with --worktree or --range", 2);
  }
  if (paths.length > 0 && !values.diff) return fail("paths after -- need --diff", 2);

  const cwd = process.cwd();
  let root: string;
  if (values.project !== undefined) {
    root = resolve(cwd, values.project);
    if (!(await stat(root).catch(() => null))?.isDirectory()) {
      return fail(`--project is not a directory: ${values.project}`, 2);
    }
  } else {
    root = await findProjectRoot(cwd);
  }
  try {
    const target = await resolveTarget({
      root,
      kind: kinds[0],
      range: values.range,
      base: values.base,
    });
    if (values.diff) process.stdout.write(await targetDiff(target, paths));
    else process.stdout.write(`${JSON.stringify(target)}\n`);
    return 0;
  } catch (e) {
    if (e instanceof GitMissingError) return fail(e.message, 2);
    if (e instanceof TargetError || e instanceof GitError) return fail(e.message, 1);
    throw e;
  }
}

process.exitCode = await main();
