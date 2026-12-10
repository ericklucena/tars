import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError, formatProblems } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { ProfileError } from "../core/stacks/profiles.ts";

declare const TARS_VERSION: string;

async function main(): Promise<number> {
  let project: string | undefined;
  try {
    project = parseArgs({ options: { project: { type: "string" } }, allowPositionals: false })
      .values.project;
  } catch (e) {
    process.stderr.write(`guidelines: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
  const cwd = process.cwd();
  const root = await projectRoot(cwd, project);
  if (root === null) {
    process.stderr.write(`guidelines: --project is not a directory: ${project}\n`);
    return 2;
  }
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
    const out = {
      root,
      tarsVersion: TARS_VERSION,
      stacks: ctx.stacks,
      layers: ctx.layers,
      warnings: ctx.warnings,
    };
    process.stdout.write(`${JSON.stringify(out)}\n`);
    return 0;
  } catch (e) {
    if (e instanceof ConfigReadError || e instanceof ProfileError) {
      process.stderr.write(`guidelines: ${e.message}\n`);
      return 2;
    }
    throw e;
  }
}

process.exitCode = await main();
