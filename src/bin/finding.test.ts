import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { commitAll, makeRepo, put, sh, tempDir } from "../core/target/test-repo.ts";

const bundle = resolve("extensions/tars/scripts/finding.mjs");

function run(dir: string, ...args: string[]) {
  return spawnSync(process.execPath, [bundle, "--project", dir, ...args], { encoding: "utf8" });
}

const base = JSON.parse(readFileSync("src/core/review/vectors/standard.json", "utf8"));

const DIR = ".tars/reviews";
const OLD = `${DIR}/2026-12-01T10-00-00-main`;
const NEW = `${DIR}/2026-12-02T10-00-00-main`;

function review(createdAt: string, over: Record<string, unknown> = {}) {
  const finding = {
    ...base.findings[0],
    id: "F1",
    title: "Wrong sum",
    location: { file: "src/main.ts", startLine: 1, endLine: 1, side: "new" },
    evidence: "total = a + b + 1;",
    suggestion: undefined,
    related: undefined,
  };
  return JSON.stringify({
    ...base,
    createdAt,
    target: { ...base.target, branch: "main" },
    findings: [finding],
    ...over,
  });
}

function repo(): string {
  const dir = makeRepo();
  put(dir, "src/main.ts", "const total = a + b + 1;\n");
  commitAll(dir, "init");
  put(dir, `${OLD}.json`, review("2026-12-01T10:00:00Z"));
  put(dir, `${NEW}.json`, review("2026-12-02T10:00:00Z"));
  return dir;
}

function ok(dir: string, ...args: string[]) {
  const r = run(dir, ...args);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}

function error(dir: string, ...args: string[]): string {
  const r = run(dir, ...args);
  assert.equal(r.status, 2, r.stdout);
  assert.equal(r.stdout, "");
  return r.stderr.trim();
}

test("the newest review by createdAt, the finding and its place; nothing is written", () => {
  const dir = repo();
  const before = readdirSync(dir, { recursive: true }).sort();
  const out = ok(dir, "--id", "f1");
  assert.equal(out.review.file, `${NEW}.json`);
  assert.equal(out.finding.title, "Wrong sum");
  assert.deepEqual(out.place, { state: "current", startLine: 1, endLine: 1 });
  assert.deepEqual(out.branch, { reviewed: "main", current: "main" });
  assert.deepEqual(readdirSync(dir, { recursive: true }).sort(), before);

  put(dir, `${OLD}.json`, review("2026-12-03T10:00:00Z"));
  assert.equal(ok(dir, "--id", "F1").review.file, `${OLD}.json`);
  put(dir, `${OLD}.json`, "{");
  assert.equal(ok(dir, "--id", "F1").review.file, `${NEW}.json`, "an older bad file is skipped");
});

test("--review takes a path or a name, with any rendering's extension or none", () => {
  const dir = repo();
  const name = OLD.slice(DIR.length + 1);
  for (const given of [`${OLD}.json`, `${OLD}.md`, `${name}.html`, name, join(dir, OLD)]) {
    assert.equal(ok(dir, "--id", "F1", "--review", given).review.file, `${OLD}.json`, given);
  }
});

test("without --id the findings are listed", () => {
  assert.deepEqual(ok(repo()).findings, [
    { id: "F1", severity: base.findings[0].severity, file: "src/main.ts", title: "Wrong sum" },
  ]);
});

test("another branch, a detached HEAD and a file that is gone", () => {
  const dir = repo();
  sh(dir, "checkout", "-q", "-b", "other");
  assert.deepEqual(ok(dir, "--id", "F1").branch, { reviewed: "main", current: "other" });
  sh(dir, "checkout", "-q", "--detach");
  assert.equal(ok(dir, "--id", "F1").branch.current, null);
  rmSync(join(dir, "src/main.ts"));
  assert.equal(ok(dir, "--id", "F1").place.state, "missing");
});

test("a finding file that links out of the project is not read", () => {
  const dir = repo();
  const outside = tempDir();
  put(outside, "main.ts", "const total = a + b + 1;\n");
  rmSync(join(dir, "src/main.ts"));
  symlinkSync(join(outside, "main.ts"), join(dir, "src/main.ts"));
  assert.equal(ok(dir, "--id", "F1").place.state, "missing");
});

test("errors: no review, unknown id, no findings, unreadable newest, options", () => {
  assert.equal(
    error(makeRepo(), "--id", "F1"),
    "finding: no review in .tars/reviews/; run /tars-review first",
  );
  const dir = repo();
  assert.equal(error(dir, "--id", "F9"), `finding: no finding F9 in ${NEW}.json (findings: F1)`);
  assert.match(error(dir, "--nope"), /^finding: /);
  assert.match(error(join(dir, "nowhere")), /^finding: --project is not a directory: /);
  assert.equal(error(dir, "--review", "nope"), "finding: review not found: nope");
  put(dir, `${NEW}.json`, review("2026-12-02T10:00:00Z", { findings: [] }));
  assert.equal(error(dir, "--id", "F1"), `finding: ${NEW}.json has no findings`);
  assert.equal(error(dir), `finding: ${NEW}.json has no findings`);
  put(dir, `${NEW}.json`, "{");
  assert.equal(
    error(dir, "--id", "F1"),
    `finding: not a TARS review this version can read: ${NEW}.json`,
  );
});

test("a review outside .tars/reviews/ is refused, a link out included", () => {
  const dir = repo();
  put(dir, "elsewhere.json", review("2026-12-02T10:00:00Z"));
  assert.equal(
    error(dir, "--review", "./elsewhere.json"),
    "finding: the review must be inside .tars/reviews/: ./elsewhere.json",
  );
  symlinkSync(join(dir, "elsewhere.json"), join(dir, DIR, "link.json"));
  assert.match(error(dir, "--review", "link"), /must be inside/);
});
