import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  ConfigReadError,
  findProjectRoot,
  formatProblems,
  loadConfig,
  personalConfigPath,
} from "../core/config/load.ts";

async function main(): Promise<number> {
  let project: string | undefined;
  try {
    project = parseArgs({ options: { project: { type: "string" } }, allowPositionals: false })
      .values.project;
  } catch (e) {
    process.stderr.write(`config: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
  const cwd = process.cwd();
  let root: string;
  if (project !== undefined) {
    root = resolve(cwd, project);
    if (!(await stat(root).catch(() => null))?.isDirectory()) {
      process.stderr.write(`config: --project is not a directory: ${project}\n`);
      return 2;
    }
  } else {
    root = await findProjectRoot(cwd);
  }
  const home = homedir();
  try {
    const result = await loadConfig({
      root,
      personalPath: personalConfigPath(process.env, home),
      home,
      cwd,
    });
    if (!result.ok) {
      process.stderr.write(formatProblems(result.problems));
      return 1;
    }
    const { ok: _ok, ...out } = result;
    process.stdout.write(`${JSON.stringify(out)}\n`);
    return 0;
  } catch (e) {
    if (e instanceof ConfigReadError) {
      process.stderr.write(`config: ${e.message}\n`);
      return 2;
    }
    throw e;
  }
}

process.exitCode = await main();
