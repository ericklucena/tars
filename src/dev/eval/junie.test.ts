import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fakeJunie } from "./fake-junie-setup.ts";
import {
  junieArgs,
  junieVersion,
  marketplaceId,
  reviewTask,
  runJunie,
  writeExtensionsFile,
} from "./junie.ts";
import { UsageError } from "./results.ts";

test("marketplaceId is the id Junie gave the author's local marketplace", () => {
  assert.equal(marketplaceId("/Users/erick/projects/tars"), "local-tars-41318029f0");
});

test("writeExtensionsFile installs tars from the local marketplace", async () => {
  const project = mkdtempSync(join(tmpdir(), "tars-ext-"));
  await writeExtensionsFile(project, "/Users/erick/projects/tars");
  assert.deepEqual(JSON.parse(readFileSync(join(project, ".junie", "extensions.json"), "utf8")), {
    "local-tars-41318029f0": {
      extensions: ["tars"],
      source: { type: "local", path: "/Users/erick/projects/tars" },
    },
  });
  assert.equal(readFileSync(join(project, ".git", "info", "exclude"), "utf8"), ".junie/\n");
});

test("junieArgs, with and without effort", () => {
  const base = { project: "/p", model: "m", level: "quick" as const };
  assert.deepEqual(junieArgs(base), [
    "--trust-project",
    "--skip-update-check",
    "--project",
    "/p",
    "--model",
    "m",
    "--output-format",
    "text",
    "Use the tars-code-review skill: quick branch",
  ]);
  const without = junieArgs(base);
  const withEffort = junieArgs({ ...base, effort: "low" });
  assert.deepEqual(withEffort, [...without.slice(0, 6), "--effort", "low", ...without.slice(6)]);
  assert.equal(reviewTask("deep"), "Use the tars-code-review skill: deep branch");
});

test("runJunie captures the exit code and the output", async () => {
  const f = fakeJunie("exit3");
  const r = await runJunie({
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

test("runJunie kills a run that takes too long", async () => {
  const f = fakeJunie("sleep");
  const r = await runJunie({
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
    runJunie({
      command: join(dir, "nope"),
      args: [],
      cwd: dir,
      env: {},
      log: join(dir, "a.log"),
      timeoutMs: 1000,
    }),
    UsageError,
  );
  await assert.rejects(junieVersion(join(dir, "nope")), UsageError);
});

test("junieVersion is the first line", async () => {
  assert.equal(await junieVersion(fakeJunie("save").command), "Junie 0.0.0-fake");
});
