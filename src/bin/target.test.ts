import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { commitAll, makeRepo, put, sh } from "../core/target/test-repo.ts";

const bundle = resolve("extensions/tars/scripts/target.mjs");

function run(args: string[], cwd: string, env: NodeJS.ProcessEnv = process.env) {
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

function repo(): string {
  const dir = makeRepo();
  put(dir, "a.txt", "one\n");
  put(dir, "b.txt", "two\n");
  commitAll(dir, "init");
  put(dir, "a.txt", "one\nchanged\n");
  put(dir, "new.txt", "n\n");
  return dir;
}

test("--worktree prints the target as one JSON line", () => {
  const dir = repo();
  const r = run(["--worktree"], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  assert.equal(r.stdout.trim().split("\n").length, 1);
  const out = JSON.parse(r.stdout);
  assert.equal(out.root, dir);
  assert.equal(out.kind, "worktree");
  assert.equal(out.label, "worktree-main");
  assert.deepEqual(
    out.files.map((f: { path: string }) => f.path),
    ["a.txt", "new.txt"],
  );
  assert.deepEqual(out.stats, { files: 2, additions: 2, deletions: 0 });
});

test("with no option, a dirty tree is the worktree; a clean one is the branch", () => {
  const dir = repo();
  assert.equal(JSON.parse(run([], dir).stdout).kind, "worktree");
  commitAll(dir, "all in");
  assert.equal(JSON.parse(run([], dir).stdout).kind, "branch");
});

test("--project selects the repository", () => {
  const dir = repo();
  const r = run(["--project", dir, "--worktree"], tmpdir());
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).root, dir);
});

test("--diff prints the unified diff, limited by paths after --", () => {
  const dir = repo();
  const all = run(["--worktree", "--diff"], dir);
  assert.equal(all.status, 0, all.stderr);
  assert.match(all.stdout, /^diff --git a\/a\.txt b\/a\.txt/m);
  assert.match(all.stdout, /new file mode/);
  const one = run(["--worktree", "--diff", "--", "a.txt"], dir);
  assert.match(one.stdout, /a\.txt/);
  assert.doesNotMatch(one.stdout, /new\.txt/);
});

test("--range and --base", () => {
  const dir = repo();
  commitAll(dir, "second");
  const r = run(["--range", "HEAD~1..HEAD"], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(
    JSON.parse(r.stdout).commits.map((c: { subject: string }) => c.subject),
    ["second"],
  );
  sh(dir, "switch", "-q", "-c", "topic");
  const b = run(["--branch", "--base", "HEAD~1"], dir);
  assert.equal(b.status, 0, b.stderr);
  assert.equal(JSON.parse(b.stdout).refs.base, "HEAD~1");
});

test("exit 1: not a git repository, a bad revision, no base, detached HEAD", () => {
  const plain = realpathSync(mkdtempSync(join(tmpdir(), "tars-plain-")));
  const none = run(["--project", plain], tmpdir());
  assert.equal(none.status, 1);
  assert.equal(none.stdout, "");
  assert.equal(none.stderr, `target: not a git repository: ${plain}\n`);

  const dir = repo();
  const bad = run(["--range=-x"], dir);
  assert.equal(bad.status, 1);
  assert.equal(bad.stderr, "target: invalid revision: -x\n");
  assert.equal(run(["--range", "nope"], dir).stderr, "target: unknown revision: nope\n");

  commitAll(dir, "c");
  sh(dir, "branch", "-m", "trunk");
  assert.equal(
    run(["--branch"], dir).stderr,
    "target: no base branch found; pass --base <branch>\n",
  );
  sh(dir, "switch", "-q", "--detach");
  assert.equal(
    run(["--branch"], dir).stderr,
    "target: HEAD is detached; use --range or --worktree\n",
  );
});

test("exit 2: bad or conflicting options, --project not a directory", () => {
  const dir = repo();
  const cases: [string[], RegExp][] = [
    [["--worktree", "--branch"], /^target: choose one of/],
    [["--base", "x", "--worktree"], /^target: --base cannot be used/],
    [["--base", "x", "--range", "a..b"], /^target: --base cannot be used/],
    [["--bogus"], /^target: /],
    [["stray"], /^target: /],
    [["--", "a.txt"], /^target: paths after -- need --diff/],
    [["--project", "/nonexistent/tars"], /^target: --project is not a directory/],
  ];
  for (const [args, message] of cases) {
    const r = run(args, dir);
    assert.equal(r.status, 2, args.join(" "));
    assert.match(r.stderr, message);
    assert.equal(r.stdout, "");
  }
});

test("git missing: exit 2", () => {
  const empty = realpathSync(mkdtempSync(join(tmpdir(), "tars-nopath-")));
  const r = run(["--worktree", "--project", empty], empty, { ...process.env, PATH: empty });
  assert.equal(r.status, 2);
  assert.equal(r.stderr, "target: git not found\n");
});
