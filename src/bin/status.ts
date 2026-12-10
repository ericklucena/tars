import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError, formatProblems, personalConfigPath } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { ProfileError } from "../core/stacks/profiles.ts";
import { renderStatus } from "../core/status/render.ts";

declare const TARS_VERSION: string;

async function main(): Promise<number> {
  let project: string | undefined;
  try {
    project = parseArgs({ options: { project: { type: "string" } }, allowPositionals: false })
      .values.project;
  } catch (e) {
    process.stderr.write(`status: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
  const cwd = process.cwd();
  const root = await projectRoot(cwd, project);
  if (root === null) {
    process.stderr.write(`status: --project is not a directory: ${project}\n`);
    return 2;
  }
  const home = homedir();
  try {
    const ctx = await loadContext({
      root,
      cwd,
      home,
      env: process.env,
      profilesDir: fileURLToPath(new URL("../profiles/", import.meta.url)),
    });
    if (!ctx.ok) {
      process.stderr.write(formatProblems(ctx.problems));
      return 1;
    }
    process.stdout.write(
      renderStatus(ctx, {
        version: TARS_VERSION,
        home,
        personalPath: personalConfigPath(process.env, home),
      }),
    );
    return 0;
  } catch (e) {
    if (e instanceof ConfigReadError || e instanceof ProfileError) {
      process.stderr.write(`status: ${e.message}\n`);
      return 2;
    }
    throw e;
  }
}

process.exitCode = await main();
