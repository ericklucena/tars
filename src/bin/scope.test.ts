import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { commitAll, makeRepo, put, sh } from "../core/target/test-repo.ts";

const scope = resolve("extensions/tars/scripts/scope.mjs");
const target = resolve("extensions/tars/scripts/target.mjs");
const configScript = resolve("extensions/tars/scripts/config.mjs");
const guidelinesScript = resolve("extensions/tars/scripts/guidelines.mjs");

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
  assert.deepEqual(Object.keys(out), [
    "target",
    "chunks",
    "notReviewed",
    "config",
    "guidelines",
    "ticket",
    "review",
  ]);
  assert.equal(out.ticket, null);
  assert.equal(out.review, null);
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

test("config and guidelines are what the config and guidelines scripts print", () => {
  const dir = repo();
  put(dir, "AGENTS.md", "# Rules\n");
  commitAll(dir, "rules");
  const out = JSON.parse(run(scope, ["--branch"], dir).stdout);
  const c = JSON.parse(run(configScript, [], dir).stdout);
  const g = JSON.parse(run(guidelinesScript, [], dir).stdout);
  assert.deepEqual(out.config, c.config);
  assert.deepEqual(
    out.guidelines,
    g.layers.flatMap((l: { sources: unknown[] }) => l.sources),
  );
  assert.deepEqual(
    out.guidelines
      .map((x: { layer: string }) => x.layer)
      .filter((l: string, i: number, a: string[]) => a.indexOf(l) === i),
    ["project", "baseline"],
  );
});

test("project sources come first, in order; a rules file keeps its paths; a missing extra file is not listed", () => {
  const dir = repo();
  put(dir, "AGENTS.md", "# Rules\n");
  put(dir, ".claude/rules/api.md", "---\npaths:\n  - src/api/**\n---\nUse the client.\n");
  put(dir, ".tars/config.yml", "guidelines:\n  extra: [docs/missing.md]\n");
  const r = run(scope, ["--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const { guidelines } = JSON.parse(r.stdout);
  const project = guidelines.filter((x: { layer: string }) => x.layer === "project");
  assert.deepEqual(
    project.map((x: { id: string }) => x.id),
    ["AGENTS.md", ".claude/rules/api.md"],
  );
  assert.deepEqual(project[1].paths, ["src/api/**"]);
  assert.ok(!guidelines.some((x: { id: string }) => x.id === "docs/missing.md"));
  assert.equal(guidelines[0].id, "AGENTS.md");
});

test("a stack's profile sits between the project and the baseline", () => {
  const dir = makeRepo();
  put(dir, "pom.xml", "<project/>\n");
  put(dir, "AGENTS.md", "x\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "f");
  put(dir, "A.java", "class A {}\n");
  commitAll(dir, "add");
  const { guidelines } = JSON.parse(run(scope, ["--branch"], dir).stdout);
  const layers = guidelines.map((x: { layer: string }) => x.layer);
  assert.deepEqual(
    layers.filter((l: string, i: number) => layers.indexOf(l) === i),
    ["project", "stack", "baseline"],
  );
  assert.ok(guidelines.some((x: { profile?: string }) => x.profile === "java"));
});

test("a repo with no stack lists only project and baseline sources", () => {
  const { guidelines } = JSON.parse(run(scope, ["--branch"], repo()).stdout);
  assert.deepEqual(
    new Set(guidelines.map((x: { layer: string }) => x.layer)),
    new Set(["baseline"]),
  );
});

test("voice.humor and review.defaultLevel come from the project config, else the defaults", () => {
  const dir = repo();
  const plain = JSON.parse(run(scope, ["--branch"], dir).stdout).config;
  assert.deepEqual([plain.voice.humor, plain.review.defaultLevel], [30, "standard"]);
  put(dir, ".tars/config.yml", "voice:\n  humor: 70\nreview:\n  defaultLevel: deep\n");
  const set = JSON.parse(run(scope, ["--branch"], dir).stdout).config;
  assert.deepEqual([set.voice.humor, set.review.defaultLevel], [70, "deep"]);
});

test("no changes: config and guidelines are still printed", () => {
  const out = JSON.parse(run(scope, ["--range", "HEAD..HEAD"], repo()).stdout);
  assert.deepEqual(out.chunks, []);
  assert.ok(out.guidelines.length > 0);
  assert.equal(out.config.version, 1);
});

test("exit 2: .tars/config.yml is a folder", () => {
  const dir = repo();
  put(dir, ".tars/config.yml/x", "x\n");
  const r = run(scope, ["--branch"], dir);
  assert.equal(r.status, 2);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /^scope: /);
});

test("ticket: from a keyed branch, with a link when tracker.baseUrl is set", () => {
  const dir = makeRepo();
  put(dir, "a.txt", "1\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/ABC-1-x");
  put(dir, "a.txt", "2\n");
  commitAll(dir, "ABC-2 change");
  const bare = JSON.parse(run(scope, ["--branch"], dir).stdout);
  assert.deepEqual(bare.ticket, { key: "ABC-1", url: null, from: "branch", others: ["ABC-2"] });
  put(dir, ".tars/config.yml", "tracker:\n  baseUrl: https://j.test\n");
  const linked = JSON.parse(run(scope, ["--branch"], dir).stdout);
  assert.equal(linked.ticket.url, "https://j.test/browse/ABC-1");
});

test("review: null without a saved review; a saved review of the same commits is reported", () => {
  const dir = makeRepo();
  put(dir, "a.txt", "1\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/x");
  put(dir, "a.txt", "2\n");
  commitAll(dir, "change");
  assert.equal(JSON.parse(run(scope, ["--branch"], dir).stdout).review, null);
  const { refs } = JSON.parse(run(scope, ["--branch"], dir).stdout).target;
  put(
    dir,
    ".tars/reviews/2026-12-10T14-30-05-feature-x.json",
    JSON.stringify({
      level: "deep",
      createdAt: "2026-12-10T14:30:05+01:00",
      target: { kind: "branch", refs: { baseSha: refs.baseSha, headSha: refs.headSha } },
      summary: { counts: { blocker: 0, major: 1, minor: 4, nit: 0 } },
    }),
  );
  assert.deepEqual(JSON.parse(run(scope, ["--branch"], dir).stdout).review, {
    file: ".tars/reviews/2026-12-10T14-30-05-feature-x.json",
    level: "deep",
    createdAt: "2026-12-10T14:30:05+01:00",
    open: { blocker: 0, major: 1 },
  });
  put(dir, "a.txt", "3\n");
  assert.equal(JSON.parse(run(scope, ["--worktree"], dir).stdout).review, null);
});
