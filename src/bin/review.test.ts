import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { validateReview } from "../core/review/validate.ts";
import { commitAll, makeRepo, put, sh } from "../core/target/test-repo.ts";

const bundle = resolve("extensions/tars/scripts/review.mjs");

function run(args: string[], cwd: string, env: NodeJS.ProcessEnv = {}) {
  const e: NodeJS.ProcessEnv = { ...process.env, ...env };
  delete e.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env: e });
}

const DRAFT = ".tars/drafts/review.json";

function finding(over: Record<string, unknown> = {}) {
  return {
    severity: "major",
    area: "correctness",
    title: "Wrong result",
    detail: "The sum is off by one.",
    location: { file: "src/main.ts", startLine: 2, endLine: 2, side: "new" },
    evidence: "total = a + b + 1;",
    confidence: "high",
    rule: "baseline/general",
    ...over,
  };
}

function draft(over: Record<string, unknown> = {}) {
  return {
    level: "standard",
    headline: "One wrong result.",
    findings: [finding()],
    dropped: 0,
    ...over,
  };
}

function writeDraft(dir: string, value: unknown, path = DRAFT): void {
  put(dir, path, typeof value === "string" ? value : JSON.stringify(value));
}

/** A repository on a feature branch with one change, and the draft folder not yet created. */
function repo(): string {
  const dir = makeRepo();
  put(dir, "src/main.ts", "const a = 1;\nconst total = a + b;\n");
  put(dir, "README.md", "hi\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/ABC-1-sum");
  put(dir, "src/main.ts", "const a = 1;\nconst total = a + b + 1;\n");
  commitAll(dir, "ABC-1 sum");
  return dir;
}

test("a valid draft on a branch: saved, validated, sorted, draft removed", () => {
  const dir = repo();
  writeDraft(
    dir,
    draft({
      findings: [
        finding({ severity: "minor", title: "b", location: { file: "src/main.ts" } }),
        finding({ severity: "blocker", title: "a" }),
      ],
      dropped: 1,
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  assert.equal(r.stdout.trim().split("\n").length, 1);
  const out = JSON.parse(r.stdout);
  assert.match(
    out.base,
    /^\.tars\/reviews\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-feature-abc-1-sum$/,
  );
  assert.equal(out.level, "standard");
  assert.deepEqual(out.counts, { blocker: 1, major: 0, minor: 1, nit: 0 });
  assert.equal(out.dropped, 1);
  assert.equal(out.notReviewed, 0);
  assert.equal(out.gitignoreCreated, true);
  assert.equal(out.files.length, 2);
  assert.equal(out.files[0], join(dir, `${out.base}.json`));
  assert.equal(out.files[1], join(dir, `${out.base}.md`));
  assert.ok(readFileSync(out.files[1], "utf8").startsWith("# Review of `feature/ABC-1-sum`"));
  assert.ok(out.chat.startsWith("**Do not merge.** One wrong result."));
  assert.ok(out.chat.endsWith(`Full review: \`${out.base}.md\`\n`));
  const review = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(validateReview(review), []);
  assert.deepEqual(
    review.findings.map((f: { id: string; title: string }) => [f.id, f.title]),
    [
      ["F1", "a"],
      ["F2", "b"],
    ],
  );
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  assert.equal(review.tool.version, pkg.version);
  assert.equal(review.target.kind, "branch");
  assert.ok(!("root" in review.target));
  assert.equal(existsSync(join(dir, DRAFT)), false);
  assert.ok(existsSync(join(dir, ".tars/.gitignore")));
});

test("a worktree target does not count the draft under .tars/", () => {
  const dir = repo();
  sh(dir, "checkout", "-q", "main");
  put(dir, "README.md", "hi there\n");
  assert.equal(existsSync(join(dir, ".tars")), false);
  writeDraft(dir, draft({ findings: [] }), DRAFT);
  // .tars/ exists only because the draft was written; the script must still leave it out
  const r = run(["--draft", DRAFT, "--worktree"], dir);
  assert.equal(r.status, 0, r.stderr);
  const review = JSON.parse(readFileSync(JSON.parse(r.stdout).files[0], "utf8"));
  assert.deepEqual(
    review.target.files.map((f: { path: string }) => f.path),
    ["README.md"],
  );
});

test("a refused draft: exit 1, one line per problem, the draft kept, nothing saved", () => {
  const dir = repo();
  writeDraft(
    dir,
    draft({
      findings: [
        finding({ location: { file: "src/nope.ts" } }),
        finding({ rule: "baseline/security#injection-x" }),
      ],
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  const lines = r.stderr.trimEnd().split("\n");
  assert.equal(lines.length, 3);
  assert.equal(
    lines[0],
    "draft: findings[0].location.file: src/nope.ts is not changed by this target",
  );
  assert.match(
    lines[1] ?? "",
    /^draft: findings\[1\]\.rule: no rule injection-x in baseline\/security \(rules: injection, /,
  );
  assert.equal(lines[2], `review: 2 problems; fix ${DRAFT} and run again`);
  assert.ok(existsSync(join(dir, DRAFT)));
  assert.equal(existsSync(join(dir, ".tars/reviews")), false);
});

test("schema problems come first and the checks are not run", () => {
  const dir = repo();
  writeDraft(
    dir,
    draft({
      findings: [finding({ severity: "critical", location: { file: "src/nope.ts" } })],
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trimEnd().split("\n"), [
    "draft: findings[0].severity: must be one of blocker, major, minor, nit (got critical)",
    `review: 1 problem; fix ${DRAFT} and run again`,
  ]);
});

test("a draft that is not JSON is one problem", () => {
  const dir = repo();
  writeDraft(dir, "{ nope");
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  const lines = r.stderr.trimEnd().split("\n");
  assert.equal(lines.length, 2);
  assert.match(lines[0] ?? "", /^draft: not valid JSON: /);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("a draft with no findings saves a review with zero counts", () => {
  const dir = repo();
  writeDraft(dir, draft({ findings: [], headline: "Nothing to report." }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.counts, { blocker: 0, major: 0, minor: 0, nit: 0 });
  assert.deepEqual(JSON.parse(readFileSync(out.files[0], "utf8")).findings, []);
});

test("a path with spaces and non-ASCII characters, in the target and the finding", () => {
  const dir = makeRepo();
  put(dir, "readme.md", "x\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/x");
  put(dir, "src/olá mundo.ts", "a\nb\n");
  commitAll(dir, "add");
  writeDraft(
    dir,
    draft({
      findings: [
        finding({
          location: { file: "src/olá mundo.ts", startLine: 1, endLine: 2, side: "new" },
          evidence: "a\nb",
        }),
      ],
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const review = JSON.parse(readFileSync(JSON.parse(r.stdout).files[0], "utf8"));
  assert.equal(review.findings[0].location.file, "src/olá mundo.ts");
});

test("--draft may be absolute, and --project selects the repository", () => {
  const dir = repo();
  writeDraft(dir, draft());
  const elsewhere = realpathSync(mkdtempSync(join(tmpdir(), "tars-cwd-")));
  const r = run(["--project", dir, "--draft", join(dir, DRAFT), "--branch"], elsewhere);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(JSON.parse(r.stdout).files[0].startsWith(dir));
});

function exit2(args: string[], cwd: string, message: RegExp) {
  const r = run(args, cwd);
  assert.equal(r.status, 2, r.stderr);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, message);
  assert.match(r.stderr, /^review: /);
}

test("exit 2: no --draft", () => exit2(["--branch"], repo(), /^review: --draft is required\n$/));

test("exit 2: an unknown option", () => exit2(["--draft", DRAFT, "--nope"], repo(), /^review: /));

test("exit 2: the draft is missing", () => {
  exit2(
    ["--draft", DRAFT, "--branch"],
    repo(),
    /^review: draft not found: \.tars\/drafts\/review\.json\n$/,
  );
});

test("exit 2: the draft is outside .tars/drafts/, even elsewhere in .tars/", () => {
  const dir = repo();
  writeDraft(dir, draft(), "draft.json");
  exit2(
    ["--draft", "draft.json", "--branch"],
    dir,
    /^review: the draft must be inside .*\.tars\/drafts: draft\.json\n$/,
  );
  writeDraft(dir, draft(), ".tars/guidelines/x.json");
  exit2(
    ["--draft", ".tars/guidelines/x.json", "--branch"],
    dir,
    /^review: the draft must be inside /,
  );
  assert.ok(existsSync(join(dir, ".tars/guidelines/x.json")));
  exit2(["--draft", "../x.json", "--branch"], dir, /^review: draft not found: \.\.\/x\.json\n$/);
  assert.ok(existsSync(join(dir, "draft.json")));
});

test("exit 2: a symbolic link under .tars/ that leads outside", () => {
  const dir = repo();
  writeDraft(dir, draft(), "outside.json");
  mkdirSync(join(dir, ".tars/drafts"), { recursive: true });
  symlinkSync(join(dir, "outside.json"), join(dir, DRAFT));
  exit2(["--draft", DRAFT, "--branch"], dir, /^review: the draft must be inside /);
  assert.ok(existsSync(join(dir, "outside.json")));
});

test("exit 2: conflicting target options", () => {
  const dir = repo();
  writeDraft(dir, draft());
  exit2(
    ["--draft", DRAFT, "--worktree", "--branch"],
    dir,
    /^review: choose one of --worktree, --branch, --range\n$/,
  );
});

test("exit 2: --project is not a directory", () => {
  exit2(
    ["--project", "/nonexistent-tars", "--draft", DRAFT],
    repo(),
    /^review: --project is not a directory: /,
  );
});

test("exit 2: invalid project config", () => {
  const dir = repo();
  put(dir, ".tars/config.yml", "voice:\n  humor: 150\n");
  writeDraft(dir, draft());
  exit2(
    ["--draft", DRAFT, "--branch"],
    dir,
    /^review: invalid config; \/tars shows the problems\n$/,
  );
});

test("exit 2: not a git repository", () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "tars-nogit-")));
  put(dir, ".tars/keep", "");
  writeDraft(dir, draft());
  exit2(["--draft", DRAFT, "--branch"], dir, /^review: target: not a git repository: /);
});

test("exit 2: an unknown revision", () => {
  const dir = repo();
  writeDraft(dir, draft());
  exit2(["--draft", DRAFT, "--range", "nope"], dir, /^review: target: unknown revision: nope\n$/);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("a second review in the same second is saved under a new name", () => {
  const dir = repo();
  const names = new Set<string>();
  for (let i = 0; i < 2; i++) {
    writeDraft(dir, draft());
    const r = run(["--draft", DRAFT, "--branch"], dir);
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    names.add(out.base);
    assert.ok(out.chat.includes(`\`${out.base}.md\``));
  }
  assert.equal(names.size, 2);
  assert.equal(readdirSync(join(dir, ".tars/reviews")).length, 4);
});

function withRenderers(dir: string, list: string): void {
  put(dir, ".tars/config.yml", `review:\n  renderers: ${list}\n`);
}

function reviewFiles(dir: string): string[] {
  return readdirSync(join(dir, ".tars/reviews")).map((f) => f.replace(/^.*\./, ""));
}

test("review.renderers [md]: the Markdown file is written, no chat in the output", () => {
  const dir = repo();
  withRenderers(dir, "[md]");
  writeDraft(dir, draft());
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal("chat" in out, false);
  assert.deepEqual(reviewFiles(dir).sort(), ["json", "md"]);
});

test("review.renderers [chat]: only the JSON is written and chat points at it", () => {
  const dir = repo();
  withRenderers(dir, "[chat]");
  writeDraft(dir, draft());
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  assert.deepEqual(reviewFiles(dir), ["json"]);
  assert.equal(out.files.length, 1);
  assert.ok(out.chat.endsWith(`Full review: \`${out.base}.json\`\n`));
});

test("review.renderers [chat, md, html]: three files, one base name, a link in the chat", () => {
  const dir = repo();
  withRenderers(dir, "[chat, md, html]");
  writeDraft(dir, draft());
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(
    out.files,
    ["json", "md", "html"].map((e) => join(dir, `${out.base}.${e}`)),
  );
  assert.equal(out.html, pathToFileURL(out.files[2]).href);
  assert.ok(out.chat.endsWith(`Open in a browser: <${out.html}>\n`));
  assert.ok(readFileSync(out.files[2], "utf8").startsWith("<!DOCTYPE html>"));
});

test("review.renderers with html and gitlab: html is written, gitlab is not rendered", () => {
  const dir = repo();
  withRenderers(dir, "[chat, html, gitlab]");
  writeDraft(dir, draft());
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(reviewFiles(dir).sort(), ["html", "json"]);
  assert.ok(out.chat.includes(`Full review: \`${out.base}.json\``));
});

test("review.renderers [html]: no chat key, an html key", () => {
  const dir = repo();
  withRenderers(dir, "[html]");
  writeDraft(dir, draft());
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  assert.equal("chat" in out, false);
  assert.match(out.html, /^file:\/\/\/.*\.html$/);
});

test("a project path with a space: the html URL is percent-encoded", () => {
  const made = repo();
  const dir = `${made}-with space`;
  renameSync(made, dir);
  withRenderers(dir, "[html]");
  writeDraft(dir, draft());
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  assert.ok(out.html.includes("-with%20space/"), out.html);
});

test("default renderers: no html key", () => {
  const dir = repo();
  writeDraft(dir, draft());
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  assert.equal("html" in out, false);
});

test("files the scope leaves out are in the saved coverage without the draft naming them", () => {
  const dir = repo();
  sh(dir, "checkout", "-q", "main");
  sh(dir, "checkout", "-q", "-b", "feature/locks");
  put(dir, "yarn.lock", "x\n");
  put(dir, "logo.png", Buffer.from([0, 1, 2]));
  put(dir, "src/main.ts", "const a = 1;\nconst total = a + b + 2;\n");
  commitAll(dir, "more");
  writeDraft(dir, draft({ findings: [] }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.notReviewed, 2);
  const review = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(review.coverage.notReviewed, [
    { path: "logo.png", reason: "binary" },
    { path: "yarn.lock", reason: "ignored", detail: "**/*.lock" },
  ]);
  assert.deepEqual(validateReview(review), []);
});

test("a not-reached entry in the draft is merged with the scope's, sorted by path", () => {
  const dir = repo();
  put(dir, "yarn.lock", "x\n");
  commitAll(dir, "lock");
  writeDraft(
    dir,
    draft({
      findings: [],
      notReviewed: [{ path: "src/main.ts", reason: "not-reached", detail: "chunk 2 of 2" }],
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const review = JSON.parse(readFileSync(JSON.parse(r.stdout).files[0], "utf8"));
  assert.deepEqual(review.coverage.notReviewed, [
    { path: "src/main.ts", reason: "not-reached", detail: "chunk 2 of 2" },
    { path: "yarn.lock", reason: "ignored", detail: "**/*.lock" },
  ]);
});

test("a draft entry with another reason, or for a file the scope lists, is refused", () => {
  const dir = repo();
  put(dir, "yarn.lock", "x\n");
  commitAll(dir, "lock");
  writeDraft(
    dir,
    draft({
      findings: [],
      notReviewed: [
        { path: "yarn.lock", reason: "not-reached" },
        { path: "src/main.ts", reason: "ignored" },
      ],
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trimEnd().split("\n"), [
    "draft: notReviewed[0].path: yarn.lock is already listed by the scope (ignored)",
    "draft: notReviewed[1].reason: the scope lists ignored, binary and too-large files; only not-reached belongs in the draft",
    `review: 2 problems; fix ${DRAFT} and run again`,
  ]);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("a finding on a file the scope leaves out is refused", () => {
  const dir = repo();
  put(dir, "yarn.lock", "x\n");
  commitAll(dir, "lock");
  writeDraft(dir, draft({ findings: [finding({ location: { file: "yarn.lock" } })] }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /^draft: findings\[0\]\.location\.file: yarn\.lock is listed as not reviewed\n/,
  );
});

test("lines outside the diff are refused with the hunk list", () => {
  const dir = repo();
  writeDraft(
    dir,
    draft({
      findings: [
        finding({ location: { file: "src/main.ts", startLine: 40, endLine: 41, side: "new" } }),
      ],
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trimEnd().split("\n"), [
    "draft: findings[0].location: lines 40–41 (new side) are not inside one hunk of src/main.ts (hunks: 1–2); narrow the range, or drop the lines to make the finding about the whole file",
    `review: 1 problem; fix ${DRAFT} and run again`,
  ]);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("evidence that is not in the file is refused", () => {
  const dir = repo();
  writeDraft(dir, draft({ findings: [finding({ evidence: "total = a + c;" })] }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /^draft: findings\[0\]\.evidence: not found in src\/main\.ts \(new side\): "total = a \+ c;"; copy the code exactly, and write … where you leave something out\n/,
  );
});

test("evidence on the old side of a deleted file is read from the base", () => {
  const dir = repo();
  sh(dir, "rm", "-q", "README.md");
  commitAll(dir, "drop readme");
  writeDraft(
    dir,
    draft({ findings: [finding({ location: { file: "README.md" }, evidence: "hi" })] }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
});

test("a related place in an unchanged file is saved", () => {
  const dir = repo();
  put(dir, "src/client.ts", "const x = 1;\nlookup(total);\n");
  commitAll(dir, "client");
  sh(dir, "checkout", "-q", "main");
  sh(dir, "checkout", "-q", "-b", "feature/related", "feature/ABC-1-sum");
  writeDraft(
    dir,
    draft({
      findings: [
        finding({
          related: [
            { file: "src/client.ts", startLine: 2, endLine: 2, evidence: "lookup(total);" },
            { file: "README.md", evidence: "hi" },
          ],
        }),
      ],
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const review = JSON.parse(readFileSync(JSON.parse(r.stdout).files[0], "utf8"));
  assert.equal(review.schemaVersion, "1.4");
  assert.equal(review.findings[0].related.length, 2);
  assert.deepEqual(validateReview(review), []);
});

test("a related place that does not exist is refused", () => {
  const dir = repo();
  writeDraft(
    dir,
    draft({ findings: [finding({ related: [{ file: "src/nowhere.ts", evidence: "x" }] })] }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.equal(
    r.stderr.split("\n")[0],
    "draft: findings[0].related[0].file: src/nowhere.ts does not exist in this version",
  );
});

test("a worktree target reads the file on disk", () => {
  const dir = repo();
  sh(dir, "checkout", "-q", "main");
  put(dir, "src/main.ts", "const a = 1;\nconst total = a + b + 9;\n");
  writeDraft(
    dir,
    draft({
      findings: [finding({ evidence: "total = a + b + 9;" })],
    }),
  );
  const r = run(["--draft", DRAFT, "--worktree"], dir);
  assert.equal(r.status, 0, r.stderr);
});

test("a deep save deletes the specialists' files and nothing else in the drafts folder", () => {
  const dir = repo();
  writeDraft(dir, draft({ level: "deep", findings: [finding({ reviewer: "correctness" })] }));
  for (const f of ["review-security.json", "review-tests.json", "notes.json", "review-x.json"]) {
    put(dir, `.tars/drafts/${f}`, "{}");
  }
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal("leftover" in out, false);
  assert.deepEqual(readdirSync(join(dir, ".tars/drafts")).sort(), ["notes.json", "review-x.json"]);
});

test("a deep save with no specialist files: exit 0 and no leftover", () => {
  const dir = repo();
  writeDraft(dir, draft({ level: "deep", findings: [finding({ reviewer: "correctness" })] }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal("leftover" in JSON.parse(r.stdout), false);
});

test("a standard save leaves the specialists' files alone", () => {
  const dir = repo();
  writeDraft(dir, draft());
  put(dir, ".tars/drafts/review-security.json", "{}");
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dir, ".tars/drafts/review-security.json")));
});

test("a deep draft without reviewers is refused", () => {
  const dir = repo();
  writeDraft(dir, draft({ level: "deep" }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /draft: findings\[0\]\.reviewer: deep findings name the specialist that raised them/,
  );
  assert.ok(existsSync(join(dir, DRAFT)));
});

const FIX = { text: "Drop the extra term.", code: "const total = a + b;" };
const onLine2 = (over: Record<string, unknown> = {}) => finding({ suggestion: FIX, ...over });

test("a suggestion with code gets the located lines as original, and the Markdown shows the pair", () => {
  const dir = repo();
  writeDraft(dir, draft({ findings: [onLine2()] }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  const review = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(validateReview(review), []);
  assert.equal(review.schemaVersion, "1.4");
  assert.deepEqual(review.findings[0].suggestion, { ...FIX, original: "const total = a + b + 1;" });
  const md = readFileSync(out.files[1], "utf8");
  assert.ok(md.includes("Before:\n\n```ts\nconst total = a + b + 1;\n```\n\nAfter:\n\n```ts\n"));
  assert.ok(md.includes("```ts\nconst total = a + b;\n```"));
});

test("a worktree target reads the file on disk: an uncommitted change shows in original", () => {
  const dir = repo();
  sh(dir, "checkout", "-q", "main");
  put(dir, "src/main.ts", "const a = 1;\nconst total = a + b + 2;\n");
  writeDraft(dir, draft({ findings: [onLine2({ evidence: "total = a + b + 2;" })] }));
  const r = run(["--draft", DRAFT, "--worktree"], dir);
  assert.equal(r.status, 0, r.stderr);
  const review = JSON.parse(readFileSync(JSON.parse(r.stdout).files[0], "utf8"));
  assert.equal(review.findings[0].suggestion.original, "const total = a + b + 2;");
});

test("a CRLF file gives an original without carriage returns", () => {
  const dir = makeRepo();
  put(dir, "src/main.ts", "const a = 1;\r\nconst total = a + b;\r\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/ABC-1-crlf");
  put(dir, "src/main.ts", "const a = 1;\r\nconst total = a + b + 1;\r\nconst z = 0;\r\n");
  commitAll(dir, "ABC-1 crlf");
  const lines = { startLine: 2, endLine: 3, side: "new" };
  writeDraft(
    dir,
    draft({
      findings: [
        onLine2({ location: { file: "src/main.ts", ...lines }, evidence: "total = a + b + 1;" }),
      ],
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const review = JSON.parse(readFileSync(JSON.parse(r.stdout).files[0], "utf8"));
  assert.equal(review.findings[0].suggestion.original, "const total = a + b + 1;\nconst z = 0;");
});

test("lines over 4000 characters leave original out and the save goes on", () => {
  const dir = makeRepo();
  put(dir, "src/main.ts", "const a = 1;\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/ABC-1-long");
  put(dir, "src/main.ts", `const a = 1;\nconst s = "${"x".repeat(4000)}";\n`);
  commitAll(dir, "ABC-1 long");
  const loc = { file: "src/main.ts", startLine: 2, endLine: 2, side: "new" };
  writeDraft(dir, draft({ findings: [onLine2({ location: loc, evidence: "const s = " })] }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  const review = JSON.parse(readFileSync(JSON.parse(r.stdout).files[0], "utf8"));
  assert.deepEqual(review.findings[0].suggestion, FIX);
});

test("a draft that carries original is refused: the script writes it, not the model", () => {
  const dir = repo();
  writeDraft(dir, draft({ findings: [onLine2({ suggestion: { ...FIX, original: "x" } })] }));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /draft: findings\[0\]\.suggestion: unknown key: original/);
  assert.ok(existsSync(join(dir, DRAFT)));
});

// The opener is a fake `open` / `xdg-open` first in PATH that records what it was given.
function withFakeOpener(dir: string): { env: NodeJS.ProcessEnv; log: string } {
  const bin = join(dir, ".fake-bin");
  const log = join(dir, ".opened");
  mkdirSync(bin);
  for (const name of ["open", "xdg-open"]) {
    const f = join(bin, name);
    writeFileSync(f, `#!/bin/sh\necho "$1" >> "${log}"\n`);
    chmodSync(f, 0o755);
  }
  return { env: { PATH: `${bin}:${process.env.PATH ?? ""}` }, log };
}

function waitFor(file: string): string {
  for (let i = 0; i < 100; i++) {
    if (existsSync(file)) return readFileSync(file, "utf8").trim();
    spawnSync("sleep", ["0.05"]);
  }
  return "";
}

const posix = { skip: process.platform === "win32" };

test("review.open: md opens the Markdown file and says so", posix, () => {
  const dir = repo();
  put(dir, ".tars/config.yml", "review:\n  open: md\n");
  const fake = withFakeOpener(dir);
  writeDraft(dir, draft());
  const r = run(["--draft", DRAFT, "--branch"], dir, fake.env);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.match(out.opened, /\.md$/);
  assert.equal("openWarning" in out, false);
  assert.equal(waitFor(fake.log), out.opened);
});

test("review.open: html with html in the renderers opens the HTML file", posix, () => {
  const dir = repo();
  put(dir, ".tars/config.yml", "review:\n  renderers: [chat, md, html]\n  open: html\n");
  const fake = withFakeOpener(dir);
  writeDraft(dir, draft());
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir, fake.env).stdout);
  assert.match(out.opened, /\.html$/);
  assert.equal(waitFor(fake.log), out.opened);
});

test("review.open: html without html in the renderers: nothing opens, a warning", posix, () => {
  const dir = repo();
  put(dir, ".tars/config.yml", "review:\n  open: html\n");
  const fake = withFakeOpener(dir);
  writeDraft(dir, draft());
  const r = run(["--draft", DRAFT, "--branch"], dir, fake.env);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal("opened" in out, false);
  assert.match(out.openWarning, /html is not in review\.renderers/);
  assert.equal(existsSync(fake.log), false);
});

test("default review.open: nothing opens and the output has no open keys", posix, () => {
  const dir = repo();
  const fake = withFakeOpener(dir);
  writeDraft(dir, draft());
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir, fake.env).stdout);
  assert.equal("opened" in out || "openWarning" in out, false);
  assert.equal(existsSync(fake.log), false);
});

const TICKET = ".tars/tickets/20261218T103000Z-ABC-1.json";

function ticketRecord(over: Record<string, unknown> = {}) {
  return {
    schemaVersion: "1.0",
    tool: { name: "tars", version: "0.2.0" },
    key: "ABC-1",
    url: "https://example.invalid/browse/ABC-1",
    fetchedAt: "2026-12-18T10:30:00Z",
    summary: "Sum the two values",
    issueType: "Story",
    status: "In Progress",
    labels: [],
    description: "The total is a plus b.",
    truncated: false,
    ...over,
  };
}

const ALIGNED = {
  status: "checked",
  compared: ["The total is a plus b", "Nothing else changes"],
  mismatches: [
    {
      kind: "unmet",
      title: "The total has an extra term",
      detail: "The sum adds 1.",
      criterion: "The total is a plus b",
      location: { file: "src/main.ts", startLine: 2, endLine: 2 },
    },
  ],
};

function deepDraft(over: Record<string, unknown> = {}) {
  return draft({
    level: "deep",
    findings: [finding({ reviewer: "correctness" })],
    ticketAlignment: ALIGNED,
    ...over,
  });
}

function ticketRepo(record: unknown = ticketRecord()): string {
  const dir = repo();
  put(dir, TICKET, JSON.stringify(record));
  return dir;
}

test("--ticket with a checked draft: saved with the alignment, the record kept", () => {
  const dir = ticketRepo();
  writeDraft(dir, deepDraft());
  const r = run(["--draft", DRAFT, "--branch", "--ticket", TICKET], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  const review = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(validateReview(review), []);
  assert.equal(review.ticketAlignment.status, "checked");
  assert.deepEqual(review.ticketAlignment.ticket, {
    key: "ABC-1",
    url: "https://example.invalid/browse/ABC-1",
    summary: "Sum the two values",
  });
  assert.equal(review.ticketAlignment.mismatches[0].id, "M1");
  assert.ok(existsSync(join(dir, TICKET)));
  assert.equal(existsSync(join(dir, DRAFT)), false);
});

test("--ticket without a checked draft: exit 2 and the draft is kept", () => {
  const dir = ticketRepo();
  writeDraft(dir, deepDraft({ ticketAlignment: undefined }));
  const r = run(["--draft", DRAFT, "--branch", "--ticket", TICKET], dir);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^review: --ticket and a checked ticketAlignment go together\n$/);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("a checked draft without --ticket: exit 2", () => {
  const dir = ticketRepo();
  writeDraft(dir, deepDraft());
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^review: --ticket and a checked ticketAlignment go together\n$/);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("--ticket outside .tars/tickets/ or not a valid record: exit 2", () => {
  const dir = ticketRepo();
  put(dir, ".tars/drafts/ticket.json", JSON.stringify(ticketRecord()));
  put(dir, ".tars/tickets/bad.json", JSON.stringify(ticketRecord({ key: "" })));
  writeDraft(dir, deepDraft());
  for (const [given, message] of [
    [".tars/drafts/ticket.json", /must be inside/],
    [".tars/tickets/missing.json", /not found/],
    [".tars/tickets/bad.json", /^review: --ticket: /],
  ] as const) {
    const r = run(["--draft", DRAFT, "--branch", "--ticket", given], dir);
    assert.equal(r.status, 2, given);
    assert.match(r.stderr, message, given);
  }
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("a criterion that was not compared: exit 1, draft kept, nothing saved", () => {
  const dir = ticketRepo();
  const bad = {
    ...ALIGNED,
    mismatches: [{ ...ALIGNED.mismatches[0], criterion: "Something else" }],
  };
  writeDraft(dir, deepDraft({ ticketAlignment: bad }));
  const r = run(["--draft", DRAFT, "--branch", "--ticket", TICKET], dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ticketAlignment/);
  assert.ok(existsSync(join(dir, DRAFT)));
  assert.ok(
    !existsSync(join(dir, ".tars/reviews")) || readdirSync(join(dir, ".tars/reviews")).length === 0,
  );
});

test("ticketAlignment in a quick draft: exit 1", () => {
  const dir = ticketRepo();
  writeDraft(dir, draft({ level: "quick", ticketAlignment: ALIGNED }));
  const r = run(["--draft", DRAFT, "--branch", "--ticket", TICKET], dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ticketAlignment: a quick review does not check the ticket; leave it out/);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("a standard draft with a checked alignment and --ticket is saved", () => {
  const dir = ticketRepo();
  writeDraft(dir, draft({ ticketAlignment: ALIGNED }));
  const r = run(["--draft", DRAFT, "--branch", "--ticket", TICKET], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  const review = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.equal(review.level, "standard");
  assert.equal(review.ticketAlignment.status, "checked");
  assert.deepEqual(validateReview(review), []);
  assert.ok(out.chat.includes("Ticket ABC-1: 1 mismatch against 2 criteria"));
});

test("a standard draft with a skipped alignment shows the reason; with none it is silent", () => {
  const dir = repo();
  const reason = "Tickets are not read: Jira rejected the token.";
  writeDraft(dir, draft({ ticketAlignment: { status: "skipped", reason } }));
  const a = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(a.status, 0, a.stderr);
  assert.ok(JSON.parse(a.stdout).chat.includes(`Ticket alignment skipped: ${reason}`));
  writeDraft(dir, draft());
  const b = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(b.status, 0, b.stderr);
  assert.ok(!JSON.parse(b.stdout).chat.includes("Ticket"));
});
