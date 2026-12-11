import assert from "node:assert/strict";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { resolveTarget } from "../target/resolve.ts";
import { commitAll, makeRepo, put, sh, tempDir } from "../target/test-repo.ts";
import { gitSource, parseHunks } from "./source.ts";

test("parseHunks: headers with and without counts", () => {
  const diff = [
    "diff --git a/a b/a",
    "@@ -1,3 +1,4 @@ function x() {",
    " ctx",
    "+added",
    "@@ -10 +11 @@",
    "-gone",
    "+new",
    "@@ -20,0 +22,2 @@",
    "+a",
    "+b",
  ].join("\n");
  assert.deepEqual(parseHunks(diff), [
    { oldStart: 1, oldLines: 3, newStart: 1, newLines: 4 },
    { oldStart: 10, oldLines: 1, newStart: 11, newLines: 1 },
    { oldStart: 20, oldLines: 0, newStart: 22, newLines: 2 },
  ]);
});

test("parseHunks: a new file, a deleted file, nothing", () => {
  assert.deepEqual(parseHunks("@@ -0,0 +1,3 @@\n+a\n+b\n+c\n"), [
    { oldStart: 0, oldLines: 0, newStart: 1, newLines: 3 },
  ]);
  assert.deepEqual(parseHunks("@@ -1,3 +0,0 @@\n-a\n-b\n-c\n"), [
    { oldStart: 1, oldLines: 3, newStart: 0, newLines: 0 },
  ]);
  assert.deepEqual(parseHunks(""), []);
  assert.deepEqual(parseHunks("Binary files a/x and b/x differ\n"), []);
});

test("parseHunks: content that looks like a header is not one", () => {
  const diff =
    "@@ -1,2 +1,2 @@\n+@@ -9,9 +9,9 @@\n @@ -8 +8 @@\n-@@ -7 +7 @@\n\\ No newline at end of file\n";
  assert.deepEqual(parseHunks(diff), [{ oldStart: 1, oldLines: 2, newStart: 1, newLines: 2 }]);
});

/** main has a.ts, old.ts and a/b.ts; the branch edits, renames and adds. */
async function branchRepo() {
  const dir = makeRepo();
  put(dir, "a.ts", "one\ntwo\nthree\n");
  put(dir, "old.ts", "alpha\nbeta\ngamma\ndelta\nepsilon\n");
  put(dir, "ol á.ts", "x\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature");
  put(dir, "a.ts", "one\nTWO\nthree\nfour\n");
  sh(dir, "mv", "old.ts", "new.ts");
  put(dir, "new.ts", "alpha\nbeta\nGAMMA\ndelta\nepsilon\n");
  put(dir, "ol á.ts", "x\ny\n");
  commitAll(dir, "change");
  return { dir, target: await resolveTarget({ root: dir, kind: "branch" }) };
}

test("branch: new is read at headSha, so a later uncommitted edit is not seen", async () => {
  const { dir, target } = await branchRepo();
  put(dir, "a.ts", "edited after the commit\n");
  const src = gitSource(target);
  assert.equal(await src.text("a.ts", "new"), "one\nTWO\nthree\nfour\n");
  assert.equal(await src.text("a.ts", "old"), "one\ntwo\nthree\n");
});

test("a renamed file: old is read under the old name, hunks come from the rename", async () => {
  const { target } = await branchRepo();
  const src = gitSource(target);
  assert.equal(await src.text("new.ts", "old"), "alpha\nbeta\ngamma\ndelta\nepsilon\n");
  assert.equal(await src.text("new.ts", "new"), "alpha\nbeta\nGAMMA\ndelta\nepsilon\n");
  const file = target.files.find((f) => f.path === "new.ts");
  assert.ok(file?.oldPath);
  assert.deepEqual(await src.hunks(file), [{ oldStart: 1, oldLines: 5, newStart: 1, newLines: 5 }]);
});

test("hunks of an edited file", async () => {
  const { target } = await branchRepo();
  const file = target.files.find((f) => f.path === "a.ts");
  assert.ok(file);
  assert.deepEqual(await gitSource(target).hunks(file), [
    { oldStart: 1, oldLines: 3, newStart: 1, newLines: 4 },
  ]);
});

test("a path with spaces and non-ASCII characters", async () => {
  const { target } = await branchRepo();
  const src = gitSource(target);
  assert.equal(await src.text("ol á.ts", "new"), "x\ny\n");
  assert.equal(await src.text("ol á.ts", "old"), "x\n");
  const file = target.files.find((f) => f.path === "ol á.ts");
  assert.ok(file);
  assert.deepEqual(await src.hunks(file), [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 2 }]);
});

test("a file that does not exist on a side is null", async () => {
  const { target } = await branchRepo();
  const src = gitSource(target);
  assert.equal(await src.text("nope.ts", "new"), null);
  assert.equal(await src.text("nope.ts", "old"), null);
  assert.equal(await src.text("a", "new"), null);
});

test("a file name with glob characters is read as itself", async () => {
  const dir = makeRepo();
  put(dir, "x.ts", "plain\n");
  put(dir, "[x].ts", "bracket\n");
  commitAll(dir, "init");
  put(dir, "x.ts", "plain\nmore\n");
  put(dir, "[x].ts", "bracket\nmore\nmore\n");
  const target = await resolveTarget({ root: dir, kind: "worktree" });
  const file = target.files.find((f) => f.path === "[x].ts");
  assert.ok(file);
  assert.deepEqual(await gitSource(target).hunks(file), [
    { oldStart: 1, oldLines: 1, newStart: 1, newLines: 3 },
  ]);
});

test("a folder is not a file, in git and on disk", async () => {
  const dir = makeRepo();
  put(dir, "lib/a.ts", "one\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature");
  put(dir, "lib/a.ts", "one\ntwo\n");
  commitAll(dir, "change");
  for (const kind of ["branch", "worktree"] as const) {
    const src = gitSource(await resolveTarget({ root: dir, kind }));
    assert.equal(await src.text("lib", "new"), null, kind);
    assert.equal(await src.text("lib", "old"), null, kind);
    assert.equal(await src.text("lib/a.ts", "new"), "one\ntwo\n", kind);
  }
});

test("worktree: new is the file on disk, an untracked file included", async () => {
  const dir = makeRepo();
  put(dir, "a.ts", "one\n");
  commitAll(dir, "init");
  put(dir, "a.ts", "one\ntwo\n");
  put(dir, "fresh.ts", "f1\nf2\nf3\n");
  const target = await resolveTarget({ root: dir, kind: "worktree" });
  const src = gitSource(target);
  assert.equal(await src.text("a.ts", "new"), "one\ntwo\n");
  assert.equal(await src.text("a.ts", "old"), "one\n");
  assert.equal(await src.text("fresh.ts", "new"), "f1\nf2\nf3\n");
  assert.equal(await src.text("fresh.ts", "old"), null);
  const fresh = target.files.find((f) => f.path === "fresh.ts");
  assert.ok(fresh);
  assert.deepEqual(await src.hunks(fresh), [
    { oldStart: 0, oldLines: 0, newStart: 1, newLines: 3 },
  ]);
});

test("worktree in a repository with no commits: the old side is missing", async () => {
  const dir = makeRepo();
  put(dir, "a.ts", "one\n");
  const target = await resolveTarget({ root: dir, kind: "worktree" });
  assert.equal(await gitSource(target).text("a.ts", "old"), null);
  assert.equal(await gitSource(target).text("a.ts", "new"), "one\n");
});

test("a project root inside a larger repository", async () => {
  const dir = makeRepo();
  put(dir, "pkg/src/a.ts", "one\n");
  put(dir, "other/a.ts", "elsewhere\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "f");
  put(dir, "pkg/src/a.ts", "one\ntwo\n");
  commitAll(dir, "change");
  const target = await resolveTarget({ root: join(dir, "pkg"), kind: "branch" });
  const src = gitSource(target);
  assert.deepEqual(
    target.files.map((f) => f.path),
    ["src/a.ts"],
  );
  assert.equal(await src.text("src/a.ts", "new"), "one\ntwo\n");
  assert.equal(await src.text("src/a.ts", "old"), "one\n");
  const file = target.files[0];
  assert.ok(file);
  assert.deepEqual(await src.hunks(file), [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 2 }]);
});

test("worktree: a symbolic link that leaves the project reads as missing", async () => {
  const dir = makeRepo();
  put(dir, "a.ts", "one\n");
  commitAll(dir, "init");
  const outside = tempDir("tars-outside-");
  writeFileSync(join(outside, "secret.txt"), "secret\n");
  symlinkSync(join(outside, "secret.txt"), join(dir, "link.txt"));
  mkdirSync(join(dir, "sub"));
  symlinkSync(join(dir, "a.ts"), join(dir, "sub/inside.ts"));
  put(dir, "a.ts", "one\nchanged\n");
  const target = await resolveTarget({ root: dir, kind: "worktree" });
  const src = gitSource(target);
  assert.equal(await src.text("link.txt", "new"), null);
  assert.equal(await src.text("sub/inside.ts", "new"), "one\nchanged\n");
});

test("reads are cached: the same promise comes back", async () => {
  const { target } = await branchRepo();
  const src = gitSource(target);
  const first = src.text("a.ts", "new");
  assert.strictEqual(src.text("a.ts", "new"), first);
  const file = target.files.find((f) => f.path === "a.ts");
  assert.ok(file);
  assert.strictEqual(src.hunks(file), src.hunks(file));
});
