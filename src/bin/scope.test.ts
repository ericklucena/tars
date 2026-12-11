import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { commitAll, makeRepo, put, sh } from "../core/target/test-repo.ts";

const scope = resolve("extensions/tars/scripts/scope.mjs");
const target = resolve("extensions/tars/scripts/target.mjs");

function run(bundle: string, args: string[], cwd: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

/** A feature branch that changes a source file, a lock file, a binary file and a generated one. */
function repo(): string {
  const dir = makeRepo();
  put(dir, "src/a.ts", "one\n");
  put(dir, "yarn.lock", "x\n");
  put(dir, "logo.png", Buffer.from([0, 1, 2, 3]));
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/x");
  put(dir, "src/a.ts", "one\ntwo\nthree\n");
  put(dir, "src/b.ts", "b\n");
  put(dir, "yarn.lock", "x\ny\n");
  put(dir, "logo.png", Buffer.from([0, 9, 9, 9, 9]));
  put(dir, "gen/generated/g.ts", "g\n");
  commitAll(dir, "change");
  return dir;
}

test("a branch: chunks, left-out files and the target as target.mjs prints it", () => {
  const dir = repo();
  const r = run(scope, ["--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  assert.equal(r.stdout.trim().split("\n").length, 1);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.chunks, [{ files: ["src/a.ts", "src/b.ts"], lines: 3 }]);
  assert.deepEqual(out.notReviewed, [
    { path: "gen/generated/g.ts", reason: "ignored", detail: "**/generated/**" },
    { path: "logo.png", reason: "binary" },
    { path: "yarn.lock", reason: "ignored", detail: "**/*.lock" },
  ]);
  const t = run(target, ["--branch"], dir);
  assert.deepEqual(out.target, JSON.parse(t.stdout));
  assert.deepEqual(Object.keys(out), ["target", "chunks", "notReviewed"]);
});

test("review.ignore: [] in the project config leaves out only binary files", () => {
  const dir = repo();
  put(dir, ".tars/config.yml", "review:\n  ignore: []\n");
  const out = JSON.parse(run(scope, ["--branch"], dir).stdout);
  assert.deepEqual(out.notReviewed, [{ path: "logo.png", reason: "binary" }]);
  assert.deepEqual(out.chunks[0].files, [
    "gen/generated/g.ts",
    "src/a.ts",
    "src/b.ts",
    "yarn.lock",
  ]);
});

test("a custom ignore list from the project config", () => {
  const dir = repo();
  put(dir, ".tars/config.yml", 'review:\n  ignore: ["src/**"]\n');
  const out = JSON.parse(run(scope, ["--branch"], dir).stdout);
  assert.deepEqual(
    out.notReviewed.map((n: { path: string; detail?: string }) => [n.path, n.detail]),
    [
      ["logo.png", undefined],
      ["src/a.ts", "src/**"],
      ["src/b.ts", "src/**"],
    ],
  );
});

test("a worktree target", () => {
  const dir = repo();
  sh(dir, "checkout", "-q", "main");
  put(dir, "src/a.ts", "one\nmore\n");
  put(dir, "yarn.lock", "changed\n");
  const out = JSON.parse(run(scope, ["--worktree"], dir).stdout);
  assert.equal(out.target.kind, "worktree");
  assert.deepEqual(out.chunks, [{ files: ["src/a.ts"], lines: 1 }]);
  assert.deepEqual(out.notReviewed, [
    { path: "yarn.lock", reason: "ignored", detail: "**/*.lock" },
  ]);
});

test("no changes: nothing to review and nothing left out", () => {
  const dir = repo();
  const out = JSON.parse(run(scope, ["--range", "HEAD..HEAD"], dir).stdout);
  assert.deepEqual([out.chunks, out.notReviewed], [[], []]);
});

test("paths with spaces and non-ASCII characters", () => {
  const dir = makeRepo();
  put(dir, "readme.md", "x\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "f");
  put(dir, "src/olá mundo.ts", "a\nb\n");
  put(dir, "my docs/ç.lock", "z\n");
  commitAll(dir, "add");
  const out = JSON.parse(run(scope, ["--branch"], dir).stdout);
  assert.deepEqual(out.chunks, [{ files: ["src/olá mundo.ts"], lines: 2 }]);
  assert.deepEqual(out.notReviewed, [
    { path: "my docs/ç.lock", reason: "ignored", detail: "**/*.lock" },
  ]);
});

test("--project selects the repository", () => {
  const dir = repo();
  const elsewhere = realpathSync(mkdtempSync(resolve(tmpdir(), "tars-cwd-")));
  const r = run(scope, ["--project", dir, "--branch"], elsewhere);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).target.root, dir);
});

test("exit 1: invalid config, with the config script's lines", () => {
  const dir = repo();
  put(dir, ".tars/config.yml", "voice:\n  humor: 150\n");
  const r = run(scope, ["--branch"], dir);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /\.tars\/config\.yml:2: voice\.humor: must be an integer from 0 to 100/);
  assert.match(r.stderr, /config: 1 problem/);
});

test("exit 1: a target that cannot be resolved", () => {
  const r = run(scope, ["--range", "nope"], repo());
  assert.equal(r.status, 1);
  assert.equal(r.stderr, "scope: target: unknown revision: nope\n");
});

test("exit 2: conflicting options, an unknown option, --project not a directory", () => {
  const dir = repo();
  const a = run(scope, ["--worktree", "--branch"], dir);
  assert.equal(a.status, 2);
  assert.equal(a.stderr, "scope: choose one of --worktree, --branch, --range\n");
  assert.equal(run(scope, ["--nope"], dir).status, 2);
  const c = run(scope, ["--project", "/nonexistent-tars"], dir);
  assert.equal(c.status, 2);
  assert.match(c.stderr, /^scope: --project is not a directory: /);
  assert.equal(c.stdout, "");
});
