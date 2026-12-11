import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  ConfigReadError,
  formatProblems,
  loadConfig,
  personalConfigPath,
} from "../core/config/load.ts";
import { projectRoot } from "../core/context.ts";
import { reviewScope } from "../core/review/scope.ts";
import { loadProfiles, ProfileError } from "../core/stacks/profiles.ts";
import { GitError, GitMissingError } from "../core/target/git.ts";
import { TARGET_ARG_OPTIONS, targetOptions } from "../core/target/options.ts";
import { resolveTarget, TargetError } from "../core/target/resolve.ts";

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
  const home = homedir();
  try {
    const profiles = await loadProfiles(fileURLToPath(new URL("../profiles/", import.meta.url)));
    const config = await loadConfig({
      root,
      personalPath: personalConfigPath(process.env, home),
      home,
      cwd,
      knownStacks: profiles.map((p) => p.name),
    });
    if (!config.ok) {
      process.stderr.write(formatProblems(config.problems));
      return 1;
    }
    const target = await resolveTarget({ root, ...chosen });
    const { chunks, notReviewed } = reviewScope(target.files, config.config.review.ignore);
    process.stdout.write(`${JSON.stringify({ target, chunks, notReviewed })}\n`);
    return 0;
  } catch (e) {
    if (e instanceof GitMissingError) return fail(e.message, 2);
    if (e instanceof TargetError || e instanceof GitError) return fail(`target: ${e.message}`, 1);
    if (e instanceof ConfigReadError || e instanceof ProfileError) return fail(e.message, 2);
    throw e;
  }
}

process.exitCode = await main();
