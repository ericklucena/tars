// Runs Junie CLI or Claude Code non-interactively for the evaluation runner
// (testing.md § The runner).
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Level } from "../../core/review/types.ts";
import { UsageError } from "./results.ts";
import { ticketSentence } from "./ticket-fixture.ts";

export type Tool = "junie" | "claude";
export type Skill = "review" | "mr" | "test-gaps";

/**
 * The task text. A Junie task cannot start with `/`, so it names the skill in words; Claude Code
 * types the command.
 */
export function taskText(
  tool: Tool,
  skill: Skill,
  level: Level | null,
  ticketFile?: string | null,
): string {
  const task = baseTask(tool, skill, level);
  return ticketFile ? `${task}\n\n${ticketSentence(ticketFile)}` : task;
}

function baseTask(tool: Tool, skill: Skill, level: Level | null): string {
  if (skill === "review") {
    return tool === "junie"
      ? `Use the tars-review skill: ${level} branch`
      : `/tars:tars-review ${level} branch`;
  }
  if (skill === "test-gaps") {
    return tool === "junie"
      ? "Use the tars-test-gaps skill: branch"
      : "/tars:tars-test-gaps branch";
  }
  return tool === "junie"
    ? "Use the tars-mr-describe skill: branch"
    : "/tars:tars-mr-describe branch";
}

export function claudeArgs(o: {
  root: string;
  model: string;
  effort?: string;
  task: string;
}): string[] {
  return [
    "-p",
    "--model",
    o.model,
    ...(o.effort === undefined ? [] : ["--effort", o.effort]),
    "--plugin-dir",
    join(o.root, "extensions", "tars"),
    "--setting-sources",
    "project",
    "--strict-mcp-config",
    "--no-session-persistence",
    "--allowedTools",
    "Bash(node *)",
    "Read",
    "Write",
    "Edit",
    "--",
    o.task,
  ];
}

export interface AgentRun {
  exitCode: number | null;
  timedOut: boolean;
  seconds: number;
}

/** Runs an agent `command` (no shell) with stdout and stderr in `log`; kills it after `timeoutMs`. */
export async function runAgent(o: {
  command: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  log: string;
  timeoutMs: number;
}): Promise<AgentRun> {
  await mkdir(join(o.log, ".."), { recursive: true });
  const out = createWriteStream(o.log);
  await new Promise<void>((resolve) => out.once("open", () => resolve()));
  const started = Date.now();
  return await new Promise<AgentRun>((resolve, reject) => {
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
export async function toolVersion(command: string): Promise<string> {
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
