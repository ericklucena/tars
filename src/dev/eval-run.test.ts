import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fakeAgent } from "./eval/fake-agent-setup.ts";
import { defaultOut } from "./eval-run.ts";

const script = resolve("src/dev/eval-run.ts");

function run(mode: string, ...args: string[]) {
  const f = fakeAgent(mode);
  const out = join(mkdtempSync(join(tmpdir(), "tars-out-")), "res");
  const r = spawnSync(
    process.execPath,
    [script, "--model", "m", "--junie", f.command, "--out", out, ...args],
    { encoding: "utf8", env: f.env },
  );
  return { r, out, f };
}

const CASES = ["--case", "java-spring/rename", "--case", "react-vite/rename", "--runs", "2"];

test("two cases, two runs: reviews, logs, manifest and report", () => {
  const { r, out } = run("save", ...CASES);
  assert.equal(r.status, 0, r.stderr);
  for (const c of ["java-spring/rename", "react-vite/rename"]) {
    for (const k of [1, 2]) {
      assert.ok(existsSync(join(out, c, `run-${k}.json`)));
      assert.ok(existsSync(join(out, c, `run-${k}.log`)));
    }
  }
  const m = JSON.parse(readFileSync(join(out, "eval-run.json"), "utf8"));
  assert.equal(m.version, "Junie 0.0.0-fake");
  assert.equal(m.skill, "review");
  assert.equal(m.tool, "junie");
  assert.equal(m.model, "m");
  assert.equal(m.effort, null);
  assert.equal(m.level, "quick");
  assert.equal(m.cases.length, 2);
  assert.ok(m.finishedAt && m.commit && m.tars && typeof m.dirty === "boolean");
  assert.match(r.stdout, /^eval-score: .* \(2 cases, 4 runs\)\n/);
  assert.match(r.stdout, /failed runs: 0 of 4\n$/);
  assert.match(r.stderr, /eval-run: java-spring\/rename run 2\/2: saved/);
});

test("mixed outcomes: the report and the failed run", () => {
  const { r } = run("save,none", "--case", "java-spring/rename", "--runs", "2");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\(1 cases, 1 runs\)/);
  assert.match(r.stdout, /failed runs: 1 of 2\n {2}java-spring\/rename run-2: no-review\n$/);
});

test("all runs fail: only the failures, exit 0", () => {
  const { r } = run("none", "--case", "java-spring/rename", "--runs", "2");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(
    r.stdout,
    "failed runs: 2 of 2\n  java-spring/rename run-1: no-review\n  java-spring/rename run-2: no-review\n",
  );
});

function fails(args: string[], message: RegExp, mode = "save") {
  const { r, out, f } = run(mode, ...args);
  assert.equal(r.status, 2, r.stdout);
  assert.match(r.stderr, message);
  return { out, f };
}

test("usage errors exit 2", () => {
  fails(["--runs", "0"], /^eval-run: --runs must be/);
  fails(["--runs", "x"], /^eval-run: --runs must be/);
  fails(["--timeout", "0"], /^eval-run: --timeout must be/);
  fails(["--level", "fast"], /^eval-run: --level must be/);
  fails(["--bogus"], /^eval-run: /);
  fails(["--case", "nope/none"], /^eval-run: nope\/none: no such case/);
  const noModel = spawnSync(process.execPath, [script], { encoding: "utf8" });
  assert.equal(noModel.status, 2);
  assert.match(noModel.stderr, /^eval-run: --model is required/);
});

test("--out must be empty or missing", () => {
  const f = fakeAgent("save");
  const out = mkdtempSync(join(tmpdir(), "tars-out-"));
  writeFileSync(join(out, "old.txt"), "x");
  const r = spawnSync(
    process.execPath,
    [script, "--model", "m", "--junie", f.command, "--out", out],
    {
      encoding: "utf8",
      env: f.env,
    },
  );
  assert.equal(r.status, 2);
  assert.match(r.stderr, /: not empty/);
});

test("a missing Junie stops before any case is built", () => {
  // The child gets a private TMPDIR, so folders other test files make in parallel are not counted.
  const scratch = mkdtempSync(join(tmpdir(), "tars-scratch-"));
  const out = join(scratch, "res");
  const r = spawnSync(
    process.execPath,
    [
      script,
      "--model",
      "m",
      "--junie",
      "/nonexistent/junie",
      "--out",
      out,
      "--case",
      "java-spring/rename",
    ],
    { encoding: "utf8", env: { ...process.env, TMPDIR: scratch } },
  );
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^eval-run: cannot start/);
  assert.deepEqual(readdirSync(scratch), []);
});

test("mr: files, manifest, check report and failures", () => {
  const f = fakeAgent("mr");
  const out = join(mkdtempSync(join(tmpdir(), "tars-out-")), "res");
  const r = spawnSync(
    process.execPath,
    [
      script,
      "--skill",
      "mr",
      "--model",
      "m",
      "--junie",
      f.command,
      "--out",
      out,
      "--case",
      "java-spring/discount-tested",
      "--runs",
      "2",
    ],
    { encoding: "utf8", env: f.env },
  );
  assert.equal(r.status, 0, r.stderr);
  for (const k of [1, 2]) {
    assert.ok(existsSync(join(out, "java-spring", "discount-tested", `run-${k}.json`)));
    assert.ok(existsSync(join(out, "java-spring", "discount-tested", `run-${k}.md`)));
  }
  const m = JSON.parse(readFileSync(join(out, "eval-run.json"), "utf8"));
  assert.deepEqual([m.skill, m.tool, m.level, m.runs], ["mr", "junie", null, 2]);
  assert.match(r.stdout, /^eval-mr-check: .* \(1 cases, 2 runs\)\n/);
  assert.match(r.stdout, /failed runs: 0 of 2\n$/);
});

test("mr through Claude Code uses --claude", () => {
  const f = fakeAgent("mr");
  const out = join(mkdtempSync(join(tmpdir(), "tars-out-")), "res");
  const r = spawnSync(
    process.execPath,
    [
      script,
      "--skill",
      "mr",
      "--tool",
      "claude",
      "--claude",
      f.command,
      "--junie",
      "/nope",
      "--model",
      "m",
      "--out",
      out,
      "--case",
      "java-spring/discount-tested",
      "--runs",
      "1",
    ],
    { encoding: "utf8", env: f.env },
  );
  assert.equal(r.status, 0, r.stderr);
  const call = JSON.parse(readFileSync(f.record, "utf8").trim());
  assert.equal(call.args.at(-1), "/tars:tars-mr-describe branch");
  assert.equal(JSON.parse(readFileSync(join(out, "eval-run.json"), "utf8")).tool, "claude");
});

test("test-gaps: files, manifest, check report and failures", () => {
  const f = fakeAgent("gaps");
  const out = join(mkdtempSync(join(tmpdir(), "tars-out-")), "res");
  const r = spawnSync(
    process.execPath,
    [
      script,
      "--skill",
      "test-gaps",
      "--model",
      "m",
      "--junie",
      f.command,
      "--out",
      out,
      "--case",
      "react-vite/tested",
    ],
    { encoding: "utf8", env: f.env },
  );
  assert.equal(r.status, 0, r.stderr);
  for (const k of [1, 2, 3]) {
    assert.ok(existsSync(join(out, "react-vite", "tested", `run-${k}.json`)));
    assert.ok(existsSync(join(out, "react-vite", "tested", `run-${k}.md`)));
  }
  const m = JSON.parse(readFileSync(join(out, "eval-run.json"), "utf8"));
  assert.deepEqual([m.skill, m.tool, m.level, m.runs], ["test-gaps", "junie", null, 3]);
  assert.match(r.stdout, /^eval-gap-check: .* \(1 cases, 3 runs\)\n/);
  assert.match(r.stdout, /failed runs: 0 of 3\n$/);
});

test("bad options exit 2", () => {
  const cases: string[][] = [
    ["--skill", "mr", "--level", "quick"],
    ["--skill", "test-gaps", "--level", "quick"],
    ["--skill", "test-gaps", "--case", "java-spring/rename"],
    ["--skill", "nope"],
    ["--tool", "nope"],
    ["--skill", "mr", "--case", "java-spring/rename"],
  ];
  for (const args of cases) {
    const { r } = run("mr", ...args);
    assert.equal(r.status, 2, args.join(" "));
    assert.match(r.stderr, /^eval-run: /);
  }
  assert.match(
    run("mr", "--skill", "mr", "--level", "quick").r.stderr,
    /--level applies to --skill review only/,
  );
});

test("defaultOut", () => {
  assert.equal(
    defaultOut("review", "junie", "quick", "2026-12-13"),
    "evals/results/2026-12-13-quick",
  );
  assert.equal(
    defaultOut("review", "claude", "deep", "2026-12-13"),
    "evals/results/2026-12-13-deep-claude",
  );
  assert.equal(defaultOut("mr", "junie", null, "2026-12-13"), "evals/results/2026-12-13-mr-junie");
  assert.equal(
    defaultOut("mr", "claude", null, "2026-12-13"),
    "evals/results/2026-12-13-mr-claude",
  );
  assert.equal(
    defaultOut("test-gaps", "junie", null, "2026-12-13"),
    "evals/results/2026-12-13-gaps-junie",
  );
});
