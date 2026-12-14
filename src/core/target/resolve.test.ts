import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { GITIGNORE } from "../output/store.ts";
import { defaultBase } from "./base.ts";
import { EMPTY_TREE } from "./git.ts";
import {
  parseNameStatus,
  parseNumstat,
  resolveTarget,
  TargetError,
  targetDiff,
} from "./resolve.ts";
import { commitAll, makeRepo, put, sh, tempDir } from "./test-repo.ts";

const paths = (t: { files: { path: string }[] }) => t.files.map((f) => f.path);

test("parseNameStatus: every status, renames, odd names", () => {
  const z = [
    "M",
    "a b.txt",
    "A",
    'q"uote.txt',
    "D",
    "new\nline.txt",
    "R087",
    "old.txt",
    "ñ/new.txt",
    "C100",
    "src.txt",
    "copy.txt",
    "T",
    "link",
    "",
  ].join("\0");
  assert.deepEqual(parseNameStatus(z), [
    { path: "a b.txt", status: "modified" },
    { path: 'q"uote.txt', status: "added" },
    { path: "new\nline.txt", status: "deleted" },
    { path: "ñ/new.txt", oldPath: "old.txt", status: "renamed" },
    { path: "copy.txt", oldPath: "src.txt", status: "copied" },
    { path: "link", status: "type-changed" },
  ]);
  assert.deepEqual(parseNameStatus(""), []);
});

test("parseNumstat: counts, binary, renames, odd names", () => {
  const z = [
    "3\t1\ta b.txt",
    "-\t-\tlogo.png",
    "0\t0\t",
    "old.txt",
    "new.txt",
    "2\t0\tnew\nline",
    "",
  ].join("\0");
  const m = parseNumstat(z);
  assert.deepEqual(m.get("a b.txt"), { additions: 3, deletions: 1, binary: false });
  assert.deepEqual(m.get("logo.png"), { additions: 0, deletions: 0, binary: true });
  assert.deepEqual(m.get("new.txt"), { additions: 0, deletions: 0, binary: false });
  assert.equal(m.has("old.txt"), false);
  assert.deepEqual(m.get("new\nline"), { additions: 2, deletions: 0, binary: false });
});

function basic(): string {
  const dir = makeRepo();
  put(dir, "a.txt", "one\ntwo\n");
  put(dir, "b.txt", "keep\n");
  put(dir, "gone.txt", "bye\n");
  put(dir, "old name.txt", "same content here\nline 2\nline 3\n");
  commitAll(dir, "init");
  return dir;
}

test("worktree: staged, unstaged, untracked, deleted and renamed; ignored files are not listed", async () => {
  const dir = basic();
  put(dir, ".gitignore", "ignored.log\n");
  sh(dir, "add", ".gitignore");
  commitAll(dir, "ignore");
  put(dir, "a.txt", "one\ntwo\nthree\n"); // unstaged
  put(dir, "staged.txt", "s\n");
  sh(dir, "add", "staged.txt"); // staged
  put(dir, "fresh.txt", "x\ny"); // untracked, no final newline
  put(dir, "ignored.log", "nope\n");
  sh(dir, "rm", "-q", "gone.txt");
  sh(dir, "mv", "old name.txt", "new name.txt");
  put(dir, "logo.png", new Uint8Array([137, 80, 0, 71]));
  const t = await resolveTarget({ root: dir, kind: "worktree" });
  assert.equal(t.kind, "worktree");
  assert.equal(t.label, "worktree-main");
  assert.equal(t.branch, "main");
  assert.equal(t.refs.headSha, null);
  assert.equal(t.refs.baseSha, sh(dir, "rev-parse", "HEAD"));
  assert.deepEqual(t.commits, []);
  assert.deepEqual(
    t.files.map((f) => [f.path, f.status, f.additions, f.deletions, f.binary]),
    [
      ["a.txt", "modified", 1, 0, false],
      ["fresh.txt", "added", 2, 0, false],
      ["gone.txt", "deleted", 0, 1, false],
      ["logo.png", "added", 0, 0, true],
      ["new name.txt", "renamed", 0, 0, false],
      ["staged.txt", "added", 1, 0, false],
    ],
  );
  assert.equal(t.files.find((f) => f.path === "new name.txt")?.oldPath, "old name.txt");
  assert.deepEqual(t.stats, { files: 6, additions: 4, deletions: 1 });
});

test("worktree: a clean tree has no files; nothing TARS keeps in .tars/ is a change", async () => {
  const dir = basic();
  assert.deepEqual((await resolveTarget({ root: dir, kind: "worktree" })).files, []);
  put(dir, ".tars/.gitignore", GITIGNORE);
  put(dir, ".tars/config.yml", "version: 1\n");
  assert.deepEqual((await resolveTarget({ root: dir, kind: "worktree" })).files, []);
});

test("worktree: an untracked .gitignore written by an earlier version is not a change", async () => {
  const dir = basic();
  put(dir, ".tars/.gitignore", "/*\n!/.gitignore\n!/config.yml\n");
  put(dir, ".tars/config.yml", "version: 1\n");
  assert.deepEqual(paths(await resolveTarget({ root: dir, kind: "worktree" })), [
    ".tars/config.yml",
  ]);
});

test("worktree: a repository with no commits compares with the empty tree", async () => {
  const dir = makeRepo();
  put(dir, "a.txt", "a\n");
  put(dir, "b.txt", "b\n");
  sh(dir, "add", "a.txt");
  const t = await resolveTarget({ root: dir, kind: "worktree" });
  assert.equal(t.refs.baseSha, EMPTY_TREE);
  assert.deepEqual(paths(t), ["a.txt", "b.txt"]);
  assert.match(await targetDiff(t), /new file mode/);
});

test("worktree: a symbolic link counts as one added line; a nested repository is skipped", async () => {
  const dir = basic();
  symlinkSync("a.txt", join(dir, "link"));
  mkdirSync(join(dir, "nested"));
  sh(join(dir, "nested"), "init", "-q");
  put(dir, "nested/x.txt", "x\n");
  const t = await resolveTarget({ root: dir, kind: "worktree" });
  assert.deepEqual(
    t.files.map((f) => [f.path, f.additions]),
    [["link", 1]],
  );
});

function featureRepo() {
  const dir = basic();
  const first = sh(dir, "rev-parse", "HEAD");
  sh(dir, "switch", "-q", "-c", "feature/ABC-1-x");
  put(dir, "a.txt", "one\ntwo\nthree\n");
  commitAll(dir, "ABC-1 first");
  put(dir, "c.txt", "c\n");
  const head = commitAll(dir, "ABC-1 second");
  sh(dir, "switch", "-q", "main");
  put(dir, "b.txt", "keep\nmore\n");
  const mainTip = commitAll(dir, "main moves on");
  sh(dir, "switch", "-q", "feature/ABC-1-x");
  return { dir, first, head, mainTip };
}

test("branch: merge base, base tip, head, commits oldest first", async () => {
  const { dir, first, head, mainTip } = featureRepo();
  const t = await resolveTarget({ root: dir, kind: "branch" });
  assert.equal(t.kind, "branch");
  assert.equal(t.label, "feature/ABC-1-x");
  assert.deepEqual(t.refs, {
    base: "main",
    head: "feature/ABC-1-x",
    baseSha: first,
    startSha: mainTip,
    headSha: head,
  });
  assert.deepEqual(
    t.commits.map((c) => c.subject),
    ["ABC-1 first", "ABC-1 second"],
  );
  assert.deepEqual(paths(t), ["a.txt", "c.txt"]);
  assert.deepEqual(t.warnings, []);
});

test("branch: uncommitted changes warn and are not part of the target", async () => {
  const { dir } = featureRepo();
  put(dir, "a.txt", "dirty\n");
  const t = await resolveTarget({ root: dir, kind: "branch" });
  assert.deepEqual(paths(t), ["a.txt", "c.txt"]);
  assert.deepEqual(t.warnings, [
    "working tree has uncommitted changes; they are not part of this target",
  ]);
  assert.doesNotMatch(await targetDiff(t), /dirty/);
});

test("branch: on the base branch itself, nothing to compare", async () => {
  const dir = basic();
  const t = await resolveTarget({ root: dir, kind: "branch" });
  assert.deepEqual(t.files, []);
  assert.deepEqual(t.commits, []);
  assert.deepEqual(t.warnings, ["the branch is its base: nothing to compare"]);
});

test("branch: errors", async () => {
  const { dir } = featureRepo();
  await assert.rejects(resolveTarget({ root: dir, kind: "branch", base: "nope" }), {
    message: "unknown revision: nope",
  });
  await assert.rejects(resolveTarget({ root: dir, kind: "branch", base: "--output=x" }), {
    message: "invalid revision: --output=x",
  });
  const detached = featureRepo().dir;
  sh(detached, "switch", "-q", "--detach");
  await assert.rejects(resolveTarget({ root: detached, kind: "branch" }), {
    message: "HEAD is detached; use --range or --worktree",
  });
  await assert.rejects(resolveTarget({ root: makeRepo(), kind: "branch" }), {
    message: "no commits yet; use --worktree",
  });
  const lonely = basic();
  sh(lonely, "branch", "-m", "trunk");
  await assert.rejects(resolveTarget({ root: lonely, kind: "branch" }), {
    message: "no base branch found; pass --base <branch>",
  });
  assert.equal(
    (await resolveTarget({ root: lonely, kind: "branch", base: "trunk" })).kind,
    "branch",
  );
});

test("branch: --base names the base", async () => {
  const { dir, first } = featureRepo();
  sh(dir, "branch", "release", first);
  const t = await resolveTarget({ root: dir, kind: "branch", base: "release" });
  assert.equal(t.refs.base, "release");
  assert.equal(t.refs.startSha, first);
});

test("not a git repository", async () => {
  const dir = tempDir();
  await assert.rejects(resolveTarget({ root: dir }), TargetError);
  await assert.rejects(resolveTarget({ root: dir }), { message: `not a git repository: ${dir}` });
});

test("default kind: dirty tree is worktree, clean is branch", async () => {
  const { dir } = featureRepo();
  assert.equal((await resolveTarget({ root: dir })).kind, "branch");
  put(dir, "new.txt", "n\n");
  assert.equal((await resolveTarget({ root: dir })).kind, "worktree");
});

test("range: A..B, A...B, one revision, root commit", async () => {
  const { dir, first, head, mainTip } = featureRepo();
  const two = await resolveTarget({ root: dir, kind: "range", range: `main..feature/ABC-1-x` });
  assert.deepEqual(two.refs, {
    base: "main",
    head: "feature/ABC-1-x",
    baseSha: mainTip,
    startSha: null,
    headSha: head,
  });
  assert.ok(paths(two).includes("b.txt")); // main's change shows as removed from the head's side

  const three = await resolveTarget({ root: dir, kind: "range", range: "main...HEAD" });
  assert.equal(three.refs.baseSha, first);
  assert.equal(three.refs.startSha, mainTip);
  assert.equal(three.refs.headSha, head);
  assert.deepEqual(paths(three), ["a.txt", "c.txt"]);
  assert.equal(three.label, "main...HEAD");

  const one = await resolveTarget({ root: dir, kind: "range", range: "HEAD" });
  assert.equal(one.refs.baseSha, sh(dir, "rev-parse", "HEAD~1"));
  assert.deepEqual(paths(one), ["c.txt"]);
  assert.deepEqual(
    one.commits.map((c) => c.subject),
    ["ABC-1 second"],
  );

  const root = await resolveTarget({ root: dir, kind: "range", range: first });
  assert.equal(root.refs.baseSha, EMPTY_TREE);
  assert.deepEqual(paths(root), ["a.txt", "b.txt", "gone.txt", "old name.txt"]);

  const open = await resolveTarget({ root: dir, kind: "range", range: "main.." });
  assert.equal(open.refs.head, "HEAD");
});

test("range: options and unknown revisions are refused", async () => {
  const { dir } = featureRepo();
  for (const range of ["-x", "--output=x", "HEAD..--output=x", ""]) {
    await assert.rejects(
      resolveTarget({ root: dir, kind: "range", range }),
      /^TargetError|invalid revision/,
      range,
    );
  }
  await assert.rejects(resolveTarget({ root: dir, kind: "range", range: "nope..HEAD" }), {
    message: "unknown revision: nope",
  });
  await assert.rejects(resolveTarget({ root: dir, kind: "range", range: "HEAD" + "~99" }), {
    message: "unknown revision: HEAD~99",
  });
});

test("a project in a subfolder lists only its own files, relative to it", async () => {
  const dir = basic();
  put(dir, "pkg/x.txt", "x\n");
  put(dir, "pkg/.tars/config.yml", "version: 1\n");
  commitAll(dir, "pkg");
  put(dir, "pkg/x.txt", "x\ny\n");
  put(dir, "pkg/new.txt", "n\n");
  put(dir, "a.txt", "outside\n");
  const t = await resolveTarget({ root: join(dir, "pkg"), kind: "worktree" });
  assert.deepEqual(paths(t), ["new.txt", "x.txt"]);
  assert.match(await targetDiff(t), /^diff --git a\/new\.txt|diff --git a\/x\.txt/m);
  assert.doesNotMatch(await targetDiff(t), /outside/);
});

test("names with spaces, quotes and non-ASCII come through unchanged", async () => {
  const dir = basic();
  put(dir, 'dir/q"uote é 日本.txt', "x\n");
  const t = await resolveTarget({ root: dir, kind: "worktree" });
  assert.deepEqual(paths(t), ['dir/q"uote é 日本.txt']);
});

test("more than 500 commits: the oldest 500 are listed, with a warning", async () => {
  const dir = basic();
  sh(dir, "switch", "-q", "-c", "long");
  const stream = Array.from({ length: 501 }, (_, i) => {
    const msg = `c${i + 1}`;
    const from = i === 0 ? "from refs/heads/main\n" : "";
    return `commit refs/heads/long\ncommitter T <t@x> ${1_700_000_000 + i} +0000\ndata ${msg.length}\n${msg}\n${from}`;
  }).join("");
  execFileSync("git", ["fast-import", "--quiet", "--force"], { cwd: dir, input: stream });
  sh(dir, "reset", "-q", "--hard", "long");
  const t = await resolveTarget({ root: dir, kind: "branch" });
  assert.equal(t.commits.length, 500);
  assert.equal(t.commits[0]?.subject, "c1");
  assert.equal(t.commits[499]?.subject, "c500");
  assert.deepEqual(t.warnings, ["commit list cut: 501 commits, the 500 oldest are listed"]);
});

test("targetDiff: hunks, one path, untracked files, paths with spaces", async () => {
  const dir = basic();
  put(dir, "a.txt", "one\nTWO\n");
  put(dir, "b.txt", "changed\n");
  put(dir, "with space.txt", "s\n");
  const t = await resolveTarget({ root: dir, kind: "worktree" });
  const all = await targetDiff(t);
  assert.match(all, /diff --git a\/a\.txt b\/a\.txt/);
  assert.match(all, /^-two\n\+TWO$/m);
  assert.match(all, /diff --git a\/with space\.txt b\/with space\.txt\nnew file mode/);
  const one = await targetDiff(t, ["a.txt"]);
  assert.match(one, /a\.txt/);
  assert.doesNotMatch(one, /b\.txt|with space/);
  const space = await targetDiff(t, ["with space.txt"]);
  assert.match(space, /new file mode/);
  assert.doesNotMatch(space, /a\.txt/);
});

test("targetDiff of a branch is the merge-base diff", async () => {
  const { dir } = featureRepo();
  const t = await resolveTarget({ root: dir, kind: "branch" });
  const diff = await targetDiff(t);
  assert.match(diff, /c\.txt/);
  assert.doesNotMatch(diff, /more/); // main's own change is not part of the branch
});

// --- default base branch ---------------------------------------------------------------

function cloneOf(source: string): string {
  const bare = join(tempDir(), "remote.git");
  execFileSync("git", ["clone", "-q", "--bare", source, bare]);
  const work = join(tempDir(), "work");
  execFileSync("git", ["clone", "-q", bare, work]);
  return work;
}

test("defaultBase: the remote's default branch", async () => {
  const work = cloneOf(basic());
  assert.equal(await defaultBase(work), "origin/main");
});

test("defaultBase: origin/main without origin/HEAD, origin/master when there is no main", async () => {
  const work = cloneOf(basic());
  sh(work, "remote", "set-head", "origin", "-d");
  assert.equal(await defaultBase(work), "origin/main");

  const master = makeRepo("master");
  put(master, "a.txt", "a\n");
  commitAll(master, "init");
  const other = cloneOf(master);
  sh(other, "remote", "set-head", "origin", "-d");
  assert.equal(await defaultBase(other), "origin/master");
});

test("defaultBase: a single remote with another name", async () => {
  const dir = basic();
  sh(dir, "remote", "add", "upstream", cloneOf(basic()));
  sh(dir, "fetch", "-q", "upstream");
  assert.equal(await defaultBase(dir), "upstream/main");
});

test("defaultBase: two remotes, none called origin, falls back to the local branch", async () => {
  const dir = basic();
  for (const name of ["one", "two"]) {
    sh(dir, "remote", "add", name, cloneOf(basic()));
    sh(dir, "fetch", "-q", name);
  }
  assert.equal(await defaultBase(dir), "main");
});

test("defaultBase: local master, and nothing", async () => {
  const master = makeRepo("master");
  put(master, "a.txt", "a\n");
  commitAll(master, "init");
  assert.equal(await defaultBase(master), "master");
  const trunk = makeRepo("trunk");
  put(trunk, "a.txt", "a\n");
  commitAll(trunk, "init");
  assert.equal(await defaultBase(trunk), undefined);
  assert.equal(await defaultBase(makeRepo()), undefined);
});

test("a stale remote-tracking branch is used as it is", async () => {
  const work = cloneOf(basic());
  sh(work, "switch", "-q", "-c", "topic");
  put(work, "t.txt", "t\n");
  commitAll(work, "topic work");
  const t = await resolveTarget({ root: work, kind: "branch" });
  assert.equal(t.refs.base, "origin/main");
  assert.deepEqual(paths(t), ["t.txt"]);
});
