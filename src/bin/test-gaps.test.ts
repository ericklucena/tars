import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { commitAll, makeRepo, put, sh } from "../core/target/test-repo.ts";
import { validateTestGaps } from "../core/test-gaps/validate.ts";

const bundle = resolve("extensions/tars/scripts/test-gaps.mjs");
const DRAFT = ".tars/drafts/test-gaps.json";

function run(args: string[], cwd: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

/** A feature branch that changes `src/app.ts`; `src/util.ts` and a lock file are not in the change. */
function repo(): string {
  const dir = makeRepo();
  put(dir, "src/app.ts", "export const a = 1;\n");
  put(dir, "src/util.ts", "export function twice(n: number) {\n  return n * 2;\n}\n");
  put(dir, "yarn.lock", "# lock\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/ABC-1-login");
  put(dir, "src/app.ts", "export const a = 2;\nexport const b = 3;\n");
  put(dir, "yarn.lock", "# lock 2\n");
  commitAll(dir, "ABC-1 change login");
  return dir;
}

function gap(over: Record<string, unknown> = {}) {
  return {
    risk: "high",
    title: "The new constant is never checked",
    detail: "Nothing reads `b`.",
    location: { file: "src/app.ts", startLine: 1, endLine: 2 },
    evidence: "export const b = 3;",
    existing: [],
    tests: [{ name: "exposesB", kind: "unit", file: "src/app.test.ts", checks: "b is 3." }],
    ...over,
  };
}

function draft(gaps: unknown[] = [gap()], over: Record<string, unknown> = {}) {
  return { headline: "One gap in the login change.", gaps, ...over };
}

const write = (dir: string, value: unknown, path = DRAFT) =>
  put(dir, path, typeof value === "string" ? value : JSON.stringify(value));

test("a valid draft on a branch: saved as JSON and Markdown, draft removed, chat printed", () => {
  const dir = repo();
  write(
    dir,
    draft([
      gap({
        risk: "low",
        title: "twice is untested",
        location: { file: "src/util.ts", startLine: 1, endLine: 3 },
        evidence: "return n * 2;",
      }),
      gap(),
    ]),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  assert.equal(r.stdout.trim().split("\n").length, 1);
  const out = JSON.parse(r.stdout);
  assert.match(
    out.base,
    /^\.tars\/test-gaps\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-feature-abc-1-login$/,
  );
  assert.deepEqual(Object.keys(out), [
    "base",
    "files",
    "counts",
    "notReviewed",
    "gitignoreCreated",
    "chat",
  ]);
  assert.deepEqual(out.files, [join(dir, `${out.base}.json`), join(dir, `${out.base}.md`)]);
  assert.deepEqual(out.counts, { high: 1, medium: 0, low: 1 });
  assert.equal(out.notReviewed, 1);
  assert.equal(out.gitignoreCreated, true);
  assert.ok(out.chat.startsWith("**Test gaps: high 1 · low 1.** One gap in the login change.\n"));
  assert.ok(out.chat.endsWith(`Full report: \`${out.base}.md\`\n`));
  assert.ok(out.chat.includes("(not changed)"));

  const report = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(validateTestGaps(report), []);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  assert.equal(report.tool.version, pkg.version);
  assert.deepEqual(
    report.gaps.map((g: { id: string; changed: boolean }) => [g.id, g.changed]),
    [
      ["G1", true],
      ["G2", false],
    ],
  );
  assert.ok(!("root" in report.target));
  assert.ok(
    readFileSync(out.files[1], "utf8").startsWith("# Test gaps in `feature/ABC-1-login`\n"),
  );
  assert.equal(existsSync(join(dir, DRAFT)), false);
  assert.ok(existsSync(join(dir, ".tars/.gitignore")));
});

test("review.ignore: a lock file is not examined, and a gap in it is refused", () => {
  const dir = repo();
  write(dir, draft([]));
  const ok = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(ok.status, 0, ok.stderr);
  const report = JSON.parse(readFileSync(JSON.parse(ok.stdout).files[0], "utf8"));
  assert.deepEqual(report.coverage.notReviewed, [
    { path: "yarn.lock", reason: "ignored", detail: "**/*.lock" },
  ]);
  write(dir, draft([gap({ location: { file: "yarn.lock" }, evidence: "lock 2" })]));
  const bad = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /gaps\[0\]\.location\.file: yarn\.lock is listed as not examined/);
});

test("a working tree: evidence is read from the disk", () => {
  const dir = repo();
  sh(dir, "checkout", "-q", "main");
  put(dir, "src/app.ts", "export const a = 9;\n");
  write(
    dir,
    draft([
      gap({
        location: { file: "src/app.ts", startLine: 1, endLine: 1 },
        evidence: "export const a = 9;",
      }),
    ]),
  );
  const r = run(["--draft", DRAFT, "--worktree"], dir);
  assert.equal(r.status, 0, r.stderr);
  const report = JSON.parse(readFileSync(JSON.parse(r.stdout).files[0], "utf8"));
  assert.equal(report.target.kind, "worktree");
  assert.equal(report.gaps[0].changed, true);
});

test("a refused draft: exit 1, one line per problem and a summary, draft kept, nothing saved", () => {
  const dir = repo();
  write(
    dir,
    draft([gap({ evidence: "not in the file" }), gap({ location: { file: "src/nowhere.ts" } })]),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.equal(
    r.stderr,
    [
      'draft: gaps[0].evidence: not found in src/app.ts: "not in the file"; copy the code exactly, and write … where you leave something out',
      "draft: gaps[1].location.file: src/nowhere.ts does not exist in this version",
      "test-gaps: 2 problems; fix .tars/drafts/test-gaps.json and run again",
      "",
    ].join("\n"),
  );
  assert.ok(existsSync(join(dir, DRAFT)));
  assert.equal(existsSync(join(dir, ".tars/test-gaps")), false);
});

test("schema problems and text that is not JSON are exit 1 too", () => {
  const dir = repo();
  write(dir, draft([gap({ id: "G1" })]));
  const schema = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(schema.status, 1);
  assert.match(schema.stderr, /^draft: gaps\[0\]: unknown key: id\n/);
  assert.match(schema.stderr, /test-gaps: 1 problem; fix/);
  write(dir, "{ not json");
  const text = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(text.status, 1);
  assert.match(text.stderr, /^draft: not valid JSON: /);
  assert.ok(existsSync(join(dir, DRAFT)));
});

function exit2(args: string[], cwd: string, pattern: RegExp) {
  const r = run(args, cwd);
  assert.equal(r.status, 2, r.stderr);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, pattern);
}

test("exit 2: options, paths and targets", () => {
  const dir = repo();
  write(dir, draft());
  exit2(["--nope"], dir, /^test-gaps: /);
  exit2(["--branch"], dir, /^test-gaps: --draft is required\n$/);
  exit2(["--draft", DRAFT, "--worktree", "--branch"], dir, /^test-gaps: /);
  exit2(["--draft", ".tars/drafts/absent.json", "--branch"], dir, /^test-gaps: draft not found: /);
  write(dir, draft(), ".tars/other.json");
  exit2(["--draft", ".tars/other.json", "--branch"], dir, /^test-gaps: the draft must be inside /);
  exit2(
    ["--draft", DRAFT, "--project", join(dir, "absent")],
    dir,
    /^test-gaps: --project is not a directory: /,
  );
  assert.ok(existsSync(join(dir, DRAFT)));

  sh(dir, "checkout", "-q", "main");
  exit2(["--draft", DRAFT, "--branch"], dir, /^test-gaps: the target has no changes: main\n$/);
  sh(dir, "checkout", "-q", "--detach");
  exit2(["--draft", DRAFT, "--branch"], dir, /^test-gaps: target: HEAD is detached/);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("exit 2: an invalid config, and a folder that is not a repository", () => {
  const dir = repo();
  write(dir, draft());
  put(dir, ".tars/config.yml", "voice:\n  humor: 150\n");
  exit2(
    ["--draft", DRAFT, "--branch"],
    dir,
    /^test-gaps: invalid config; \/tars shows the problems\n$/,
  );
  const plain = realpathSync(mkdtempSync(join(tmpdir(), "tars-gaps-")));
  write(plain, draft());
  exit2(["--draft", DRAFT, "--branch"], plain, /^test-gaps: target: not a git repository: /);
});
