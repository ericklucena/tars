import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError, formatProblems } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { latestReview } from "../core/review/latest.ts";
import { reviewScope } from "../core/review/scope.ts";
import { ProfileError } from "../core/stacks/profiles.ts";
import { GitError, GitMissingError } from "../core/target/git.ts";
import { TARGET_ARG_OPTIONS, targetOptions } from "../core/target/options.ts";
import { resolveTarget, TargetError } from "../core/target/resolve.ts";
import { ticketOf } from "../core/ticket.ts";

function fail(message: string, code: number): number {
  process.stderr.write(`scope: ${message}\n`);
  return code;
}

async function main(): Promise<number> {
  let values: ReturnType<typeof parseArgs<{ options: typeof TARGET_ARG_OPTIONS }>>["values"];
  try {
    values = parseArgs({ options: TARGET_ARG_OPTIONS, allowPositionals: false }).values;
  } catch (e) {
    return fail((e as Error).message.split("\n")[0] as string, 2);
  }
  const chosen = targetOptions(values);
  if ("error" in chosen) return fail(chosen.error, 2);
  const cwd = process.cwd();
  const root = await projectRoot(cwd, values.project);
  if (root === null) return fail(`--project is not a directory: ${values.project}`, 2);
  try {
    const ctx = await loadContext({
      root,
      cwd,
      home: homedir(),
      env: process.env,
      profilesDir: fileURLToPath(new URL("../profiles/", import.meta.url)),
    });
    if (!ctx.ok) {
      process.stderr.write(formatProblems(ctx.problems));
      return 1;
    }
    const target = await resolveTarget({ root, ...chosen });
    const { chunks, notReviewed } = reviewScope(target.files, ctx.config.review.ignore);
    const guidelines = ctx.layers.flatMap((l) => l.sources);
    const ticket = ticketOf(target, ctx.config.tracker);
    const review = await latestReview(root, target);
    const out = { target, chunks, notReviewed, config: ctx.config, guidelines, ticket, review };
    process.stdout.write(`${JSON.stringify(out)}\n`);
    return 0;
  } catch (e) {
    if (e instanceof GitMissingError) return fail(e.message, 2);
    if (e instanceof TargetError || e instanceof GitError) return fail(`target: ${e.message}`, 1);
    if (e instanceof ConfigReadError || e instanceof ProfileError) return fail(e.message, 2);
    throw e;
  }
}

process.exitCode = await main();
