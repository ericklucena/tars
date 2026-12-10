import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  ConfigReadError,
  findProjectRoot,
  formatProblems,
  loadConfig,
  personalConfigPath,
} from "../core/config/load.ts";
import { loadProfiles, ProfileError } from "../core/stacks/profiles.ts";
import { resolveStacks } from "../core/stacks/resolve.ts";

async function main(): Promise<number> {
  let project: string | undefined;
  try {
    project = parseArgs({ options: { project: { type: "string" } }, allowPositionals: false })
      .values.project;
  } catch (e) {
    process.stderr.write(`stacks: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
  const cwd = process.cwd();
  let root: string;
  if (project !== undefined) {
    root = resolve(cwd, project);
    if (!(await stat(root).catch(() => null))?.isDirectory()) {
      process.stderr.write(`stacks: --project is not a directory: ${project}\n`);
      return 2;
    }
  } else {
    root = await findProjectRoot(cwd);
  }
  const home = homedir();
  try {
    const profiles = await loadProfiles(fileURLToPath(new URL("../profiles/", import.meta.url)));
    const loaded = await loadConfig({
      root,
      personalPath: personalConfigPath(process.env, home),
      home,
      cwd,
      knownStacks: profiles.map((p) => p.name),
    });
    if (!loaded.ok) {
      process.stderr.write(formatProblems(loaded.problems));
      return 1;
    }
    const { source, stacks } = await resolveStacks(root, loaded.config, profiles);
    process.stdout.write(`${JSON.stringify({ root, source, stacks })}\n`);
    return 0;
  } catch (e) {
    if (e instanceof ConfigReadError || e instanceof ProfileError) {
      process.stderr.write(`stacks: ${e.message}\n`);
      return 2;
    }
    throw e;
  }
}

process.exitCode = await main();
