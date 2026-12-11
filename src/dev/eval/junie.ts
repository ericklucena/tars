// Runs Junie CLI non-interactively for the evaluation runner (testing.md § The runner).
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Level } from "../../core/review/types.ts";
import { UsageError } from "./results.ts";

/** The id Junie gives a local marketplace (extension-format.md § Manifests). */
export function marketplaceId(root: string): string {
  return `local-${basename(root)}-${createHash("sha1").update(root).digest("hex").slice(0, 10)}`;
}

/**
 * Writes the project-scope file that installs `tars` from the marketplace at `root`, and lists
 * `.junie/` in the repository's `.git/info/exclude`, so the review sees a clean working tree.
 */
export async function writeExtensionsFile(project: string, root: string): Promise<void> {
  await mkdir(join(project, ".junie"), { recursive: true });
  const value = {
    [marketplaceId(root)]: { extensions: ["tars"], source: { type: "local", path: root } },
  };
  await writeFile(
    join(project, ".junie", "extensions.json"),
    `${JSON.stringify(value, null, 4)}\n`,
  );
  await mkdir(join(project, ".git", "info"), { recursive: true });
  await appendFile(join(project, ".git", "info", "exclude"), ".junie/\n");
}

/** A task cannot start with `/` in Junie's headless mode, so it names the skill in words. */
export const reviewTask = (level: Level): string =>
  `Use the tars-code-review skill: ${level} branch`;

export function junieArgs(o: {
  project: string;
  model: string;
  effort?: string;
  level: Level;
}): string[] {
  return [
    "--trust-project",
    "--skip-update-check",
    "--project",
    o.project,
    "--model",
    o.model,
    ...(o.effort === undefined ? [] : ["--effort", o.effort]),
    "--output-format",
    "text",
    reviewTask(o.level),
  ];
}

export interface JunieRun {
  exitCode: number | null;
  timedOut: boolean;
  seconds: number;
}

/** Runs `command` (no shell) with stdout and stderr in `log`; kills it after `timeoutMs`. */
export async function runJunie(o: {
  command: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  log: string;
  timeoutMs: number;
}): Promise<JunieRun> {
  await mkdir(join(o.log, ".."), { recursive: true });
  const out = createWriteStream(o.log);
  await new Promise<void>((resolve) => out.once("open", () => resolve()));
  const started = Date.now();
  return await new Promise<JunieRun>((resolve, reject) => {
    const child = spawn(o.command, o.args, { cwd: o.cwd, env: o.env, stdio: ["ignore", out, out] });
    let timedOut = false;
    let killer: NodeJS.Timeout | undefined;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      killer = setTimeout(() => child.kill("SIGKILL"), 10_000);
    }, o.timeoutMs);
    child.once("error", (e) => {
      clearTimeout(timer);
      out.end();
      reject(new UsageError(`cannot start ${o.command}: ${e.message}`));
    });
    child.once("close", (exitCode) => {
      clearTimeout(timer);
      clearTimeout(killer);
      out.end(() =>
        resolve({ exitCode, timedOut, seconds: Math.round((Date.now() - started) / 100) / 10 }),
      );
    });
  });
}

/** The first line of `<command> --version`. */
export async function junieVersion(command: string): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const child = spawn(command, ["--version"], { stdio: ["ignore", "pipe", "ignore"] });
    let text = "";
    child.stdout.on("data", (d) => {
      text += d;
    });
    child.once("error", (e) => reject(new UsageError(`cannot start ${command}: ${e.message}`)));
    child.once("close", () => {
      const line = text.split("\n").find((l) => l.trim() !== "");
      resolve(line?.trim() ?? "unknown");
    });
  });
}
