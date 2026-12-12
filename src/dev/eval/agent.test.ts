import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { claudeArgs, runAgent, taskText, toolVersion } from "./agent.ts";
import { fakeAgent } from "./fake-agent-setup.ts";
import { UsageError } from "./results.ts";

test("taskText: Junie names the skill, Claude Code types the command", () => {
  assert.equal(taskText("junie", "review", "deep"), "Use the tars-code-review skill: deep branch");
  assert.equal(taskText("claude", "review", "quick"), "/tars:tars-review quick branch");
  assert.equal(taskText("junie", "mr", null), "Use the tars-mr-description skill: branch");
  assert.equal(taskText("claude", "mr", null), "/tars:tars-mr-describe branch");
  assert.equal(taskText("junie", "test-gaps", null), "Use the tars-test-gap-report skill: branch");
  assert.equal(taskText("claude", "test-gaps", null), "/tars:tars-test-gaps branch");
});

test("claudeArgs, with and without effort", () => {
  const o = { root: "/r", model: "m", task: "/tars:tars-mr-describe branch" };
  const without = claudeArgs(o);
  assert.deepEqual(without, [
    "-p",
    "--model",
    "m",
    "--plugin-dir",
    "/r/extensions/tars",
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
    "/tars:tars-mr-describe branch",
  ]);
  assert.deepEqual(claudeArgs({ ...o, effort: "low" }), [
    ...without.slice(0, 3),
    "--effort",
    "low",
    ...without.slice(3),
  ]);
});

test("runAgent captures the exit code and the output", async () => {
  const f = fakeAgent("exit3");
  const r = await runAgent({
    command: f.command,
    args: ["--project", f.dir, "x: quick branch"],
    cwd: f.dir,
    env: f.env,
    log: join(f.dir, "logs", "a.log"),
    timeoutMs: 30_000,
  });
  assert.equal(r.exitCode, 3);
  assert.equal(r.timedOut, false);
  assert.match(readFileSync(join(f.dir, "logs", "a.log"), "utf8"), /fake junie output/);
});

test("runAgent kills a run that takes too long", async () => {
  const f = fakeAgent("sleep");
  const r = await runAgent({
    command: f.command,
    args: ["--project", f.dir, "x: quick branch"],
    cwd: f.dir,
    env: f.env,
    log: join(f.dir, "a.log"),
    timeoutMs: 300,
  });
  assert.equal(r.timedOut, true);
});

test("a missing command is a UsageError", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tars-ext-"));
  await assert.rejects(
    runAgent({
      command: join(dir, "nope"),
      args: [],
      cwd: dir,
      env: {},
      log: join(dir, "a.log"),
      timeoutMs: 1000,
    }),
    UsageError,
  );
  await assert.rejects(toolVersion(join(dir, "nope")), UsageError);
});

test("toolVersion is the first line", async () => {
  assert.equal(await toolVersion(fakeAgent("save").command), "Junie 0.0.0-fake");
});
