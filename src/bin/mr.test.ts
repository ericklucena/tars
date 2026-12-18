import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { validateMr } from "../core/mr/validate.ts";
import { commitAll, makeRepo, put, sh } from "../core/target/test-repo.ts";

const bundle = resolve("extensions/tars/scripts/mr.mjs");
const DRAFT = ".tars/drafts/mr.json";

function run(args: string[], cwd: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

/** A feature branch with a source change and a new test file, in two commits. */
function repo(branch = "feature/ABC-1-login", key = "ABC-1 "): { dir: string; testsSha: string } {
  const dir = makeRepo();
  put(dir, "src/app.ts", "export const a = 1;\n");
  put(dir, "README.md", "hi\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", branch);
  put(dir, "src/app.ts", "export const a = 2;\n");
  commitAll(dir, `${key}change login`);
  put(dir, "src/app.test.ts", "test('a', () => {});\n");
  const testsSha = commitAll(dir, `${key}add login tests`);
  return { dir, testsSha };
}

function draft(testsSha: string, over: Record<string, unknown> = {}) {
  return {
    title: { type: "feat", summary: "Add login" },
    summary: "Users could not sign in.",
    approach: "The login handler now returns 2.",
    reviewerGuide: { start: [{ file: "src/app.ts", note: "the change" }], focus: [] },
    testing: {
      evidence: [
        { kind: "test-file", file: "src/app.test.ts", note: "covers it" },
        { kind: "commit", sha: testsSha.slice(0, 7), note: "added the test" },
      ],
    },
    risk: { level: "low", reason: "Small and covered.", rollback: "Revert the merge." },
    ...over,
  };
}

const write = (dir: string, value: unknown, path = DRAFT) =>
  put(dir, path, typeof value === "string" ? value : JSON.stringify(value));

test("a valid draft on a branch: saved as JSON and Markdown, draft removed, chat printed", () => {
  const { dir, testsSha } = repo();
  write(dir, draft(testsSha));
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  assert.equal(r.stdout.trim().split("\n").length, 1);
  const out = JSON.parse(r.stdout);
  assert.match(out.base, /^\.tars\/mr\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-feature-abc-1-login$/);
  assert.equal(out.title, "ABC-1 feat: Add login");
  assert.equal(out.gitignoreCreated, true);
  assert.deepEqual(Object.keys(out), ["base", "files", "title", "gitignoreCreated", "chat"]);
  assert.deepEqual(out.files, [join(dir, `${out.base}.json`), join(dir, `${out.base}.md`)]);
  assert.ok(out.chat.startsWith("**MR description drafted.** feat · ABC-1 · risk low\n"));
  assert.ok(out.chat.includes("Title: `ABC-1 feat: Add login`"));
  assert.ok(out.chat.endsWith(`Draft: \`${out.base}.md\`\n`));
  assert.ok(!out.chat.includes("No evidence"));

  const mr = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(validateMr(mr), []);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  assert.equal(mr.tool.version, pkg.version);
  assert.equal(mr.ticket.key, "ABC-1");
  assert.equal(mr.ticket.from, "branch");
  assert.equal(mr.review, null);
  assert.equal(mr.target.kind, "branch");
  assert.ok(!("root" in mr.target));
  assert.equal(mr.testing.evidence[1].sha, testsSha);
  assert.equal(mr.testing.evidence[1].subject, "ABC-1 add login tests");
  assert.equal(mr.form, "short");
  assert.ok(out.chat.includes("Short form: Summary, How it was tested, Risk and rollback"));
  const md = readFileSync(out.files[1], "utf8");
  assert.ok(md.startsWith("## Summary\n\n**Ticket:** ABC-1\n\nUsers could not sign in.\n"));
  assert.ok(
    md.includes(`Commit \`${testsSha.slice(0, 7)}\` ABC-1 add login tests: added the test`),
  );
  assert.equal(existsSync(join(dir, DRAFT)), false);
  assert.ok(existsSync(join(dir, ".tars/.gitignore")));
});

const TICKET = ".tars/tickets/20261218T103000Z-ABC-1.json";

function ticketRecord(over: Record<string, unknown> = {}) {
  return {
    schemaVersion: "1.0",
    tool: { name: "tars", version: "0.2.0" },
    key: "ABC-1",
    url: "https://example.invalid/browse/ABC-1",
    fetchedAt: "2026-12-18T10:30:00Z",
    summary: "Let people sign in",
    issueType: "Story",
    status: "In Progress",
    labels: [],
    description: "People cannot sign in.",
    truncated: false,
    ...over,
  };
}

test("--ticket: the ticket's title is in the saved JSON and the ticket line", () => {
  const { dir, testsSha } = repo();
  put(dir, TICKET, JSON.stringify(ticketRecord()));
  write(dir, draft(testsSha));
  const r = run(["--draft", DRAFT, "--branch", "--ticket", TICKET], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  const mr = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(validateMr(mr), []);
  assert.equal(mr.ticket.summary, "Let people sign in");
  assert.ok(
    readFileSync(out.files[1], "utf8").startsWith(
      "## Summary\n\n**Ticket:** ABC-1: Let people sign in\n\n",
    ),
  );
  assert.ok(existsSync(join(dir, TICKET)));
});

test("without --ticket the ticket's summary is null", () => {
  const { dir, testsSha } = repo();
  write(dir, draft(testsSha));
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  assert.equal(JSON.parse(readFileSync(out.files[0], "utf8")).ticket.summary, null);
});

test("--ticket that does not fit the change: exit 2, draft kept, nothing saved", () => {
  const { dir, testsSha } = repo();
  put(dir, ".tars/tickets/other.json", JSON.stringify(ticketRecord({ key: "ABC-2" })));
  put(dir, ".tars/drafts/ticket.json", JSON.stringify(ticketRecord()));
  put(dir, ".tars/tickets/bad.json", JSON.stringify(ticketRecord({ key: "" })));
  write(dir, draft(testsSha));
  for (const [given, message] of [
    [
      ".tars/tickets/other.json",
      /^mr: --ticket: the record is for ABC-2, the change's ticket is ABC-1/,
    ],
    [".tars/drafts/ticket.json", /must be inside/],
    [".tars/tickets/missing.json", /not found/],
    [".tars/tickets/bad.json", /^mr: --ticket: /],
  ] as const) {
    const r = run(["--draft", DRAFT, "--branch", "--ticket", given], dir);
    assert.equal(r.status, 2, given);
    assert.match(r.stderr, message, given);
  }
  assert.ok(existsSync(join(dir, DRAFT)));
  assert.equal(existsSync(join(dir, ".tars/mr")), false);
});

test("--ticket on a change with no ticket key: exit 2", () => {
  const { dir, testsSha } = repo("feature/login", "");
  put(dir, TICKET, JSON.stringify(ticketRecord()));
  write(dir, draft(testsSha));
  const r = run(["--draft", DRAFT, "--branch", "--ticket", TICKET], dir);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /the change's ticket is none/);
});

test("with no evidence the description and the chat say so", () => {
  const { dir, testsSha } = repo();
  write(dir, draft(testsSha, { testing: { evidence: [] } }));
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  assert.ok(out.chat.includes("No evidence of testing found."));
  assert.ok(
    readFileSync(out.files[1], "utf8").includes("No evidence of testing in the changed files"),
  );
});

test("mr.titleFormat is honoured, with the key found in a commit", () => {
  const { dir, testsSha } = repo("feature/login");
  put(dir, ".tars/config.yml", "mr:\n  titleFormat: '[{key}] {summary} ({type})'\n");
  write(dir, draft(testsSha));
  const mr = JSON.parse(
    readFileSync(JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout).files[0], "utf8"),
  );
  assert.equal(mr.title.text, "[ABC-1] Add login (feat)");
  assert.equal(mr.ticket.from, "commit");
});

test("four changed files: the full form", () => {
  const { dir, testsSha } = repo();
  for (const name of ["b", "c"]) put(dir, `src/${name}.ts`, "export const x = 1;\n");
  commitAll(dir, "ABC-1 more files");
  write(dir, draft(testsSha));
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  const mr = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.equal(mr.form, "full");
  assert.deepEqual(validateMr(mr), []);
  assert.ok(readFileSync(out.files[1], "utf8").includes("## Approach\n\n"));
});

test("no ticket key anywhere: a title without one, and no ticket line or section", () => {
  const { dir, testsSha } = repo("feature/login", "");
  write(dir, draft(testsSha));
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  assert.equal(out.title, "feat: Add login");
  assert.ok(out.chat.startsWith("**MR description drafted.** feat · risk low\n"));
  const mr = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.equal(mr.ticket, null);
  const md = readFileSync(out.files[1], "utf8");
  assert.ok(!md.includes("Ticket"));
  assert.ok(md.startsWith("## Summary\n\nUsers could not sign in.\n"));
});

test("a matching saved review is recorded and its open findings are told", () => {
  const { dir, testsSha } = repo();
  const baseSha = sh(dir, "merge-base", "main", "HEAD");
  const headSha = sh(dir, "rev-parse", "HEAD");
  put(
    dir,
    ".tars/reviews/2026-12-10T14-30-05-feature-abc-1-login.json",
    JSON.stringify({
      level: "standard",
      createdAt: "2026-12-10T14:30:05+01:00",
      target: { kind: "branch", refs: { baseSha, headSha } },
      summary: { counts: { blocker: 1, major: 2, minor: 0, nit: 0 } },
    }),
  );
  write(dir, draft(testsSha));
  const out = JSON.parse(run(["--draft", DRAFT, "--branch"], dir).stdout);
  const mr = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(mr.review, {
    file: ".tars/reviews/2026-12-10T14-30-05-feature-abc-1-login.json",
    level: "standard",
    createdAt: "2026-12-10T14:30:05+01:00",
    open: { blocker: 1, major: 2 },
  });
  assert.ok(
    out.chat.includes(
      "Open in that review: blocker 1 · major 2. The description does not list them.",
    ),
  );
  assert.ok(!readFileSync(out.files[1], "utf8").includes("blocker"));
});

test("a working tree: described, but a commit cannot be evidence", () => {
  const { dir } = repo();
  put(dir, "src/app.ts", "export const a = 3;\n");
  write(
    dir,
    draft("abcdef0", { testing: { evidence: [{ kind: "commit", sha: "abcdef0", note: "n" }] } }),
  );
  const bad = run(["--draft", DRAFT, "--worktree"], dir);
  assert.equal(bad.status, 1);
  assert.match(
    bad.stderr,
    /testing\.evidence\[0\]\.sha: not a commit of the target: abcdef0 \(the working tree has no commits\)/,
  );
  write(dir, draft("abcdef0", { testing: { evidence: [] } }));
  const ok = run(["--draft", DRAFT, "--worktree"], dir);
  assert.equal(ok.status, 0, ok.stderr);
  const mr = JSON.parse(readFileSync(JSON.parse(ok.stdout).files[0], "utf8"));
  assert.deepEqual(
    mr.target.files.map((f: { path: string }) => f.path),
    ["src/app.ts"],
  );
  assert.equal(mr.target.kind, "worktree");
});

test("a refused draft: exit 1, one line per problem and a summary, draft kept, nothing saved", () => {
  const { dir, testsSha } = repo();
  write(
    dir,
    draft(testsSha, {
      summary: "N/A",
      reviewerGuide: { start: [{ file: "src/other.ts", note: "n" }], focus: [] },
    }),
  );
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.equal(
    r.stderr,
    [
      "draft: reviewerGuide.start[0].file: not a changed file of the target: src/other.ts",
      'draft: summary: leave the section out instead of writing "N/A"',
      "mr: 2 problems; fix .tars/drafts/mr.json and run again",
      "",
    ].join("\n"),
  );
  assert.ok(existsSync(join(dir, DRAFT)));
  assert.equal(existsSync(join(dir, ".tars/mr")), false);
});

test("schema problems and text that is not JSON are exit 1 too", () => {
  const { dir, testsSha } = repo();
  write(dir, draft(testsSha, { extra: 1 }));
  const schema = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(schema.status, 1);
  assert.match(schema.stderr, /^draft: unknown key: extra\n/);
  assert.match(schema.stderr, /mr: 1 problem; fix/);
  write(dir, "{ not json");
  const text = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(text.status, 1);
  assert.match(text.stderr, /^draft: not valid JSON: /);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("a draft without a reviewer guide: the refusal says what to write, and that saves", () => {
  const { dir, testsSha } = repo();
  const { reviewerGuide: _guide, ...noGuide } = draft(testsSha);
  write(dir, noGuide);
  const bad = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(bad.status, 1);
  assert.ok(
    bad.stderr.includes(
      'draft: missing key: reviewerGuide; every draft has one, a small change too: "reviewerGuide": { "start": [{ "file": "<changed file>", "note": "<what to look at>" }], "focus": [] }\n',
    ),
    bad.stderr,
  );
  write(dir, {
    ...noGuide,
    reviewerGuide: { start: [{ file: "src/app.ts", note: "the change" }], focus: [] },
  });
  const ok = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(ok.status, 0, ok.stderr);
});

test("an approach diagram: checked against the project and rendered as Mermaid", () => {
  const { dir, testsSha } = repo();
  const diagram = (file: string) => ({
    approach: {
      kind: "sequence",
      title: "Login",
      participants: [
        { id: "ui", label: "Form" },
        { id: "app", label: "App", source: { file } },
      ],
      steps: [{ message: { from: "ui", to: "app", text: "sign in", style: "call" } }],
    },
  });
  write(dir, draft(testsSha, { diagrams: diagram("src/missing.ts") }));
  const bad = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^draft: diagrams\.approach\.participants\[1\]\.source\.file: /m);
  write(dir, draft(testsSha, { diagrams: diagram("src/app.ts") }));
  const ok = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(ok.status, 0, ok.stderr);
  const out = JSON.parse(ok.stdout);
  const mr = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.equal(mr.form, "full");
  assert.ok(readFileSync(out.files[1], "utf8").includes("```mermaid\nsequenceDiagram\n"));
  assert.ok(out.chat.includes("Full form: Summary, Approach (diagram),"));
});

test("a deployment diagram: only with notes, checked against the project, rendered in them", () => {
  const { dir, testsSha } = repo();
  const er = (file: string) => ({
    deployment: {
      kind: "er",
      title: "Orders",
      entities: [
        {
          id: "orders",
          label: "orders",
          attributes: [{ type: "DECIMAL(12, 2)", name: "amount" }],
          source: { file },
        },
        { id: "customers", label: "customers", attributes: [] },
      ],
      relationships: [
        {
          from: "customers",
          to: "orders",
          fromCardinality: "exactly-one",
          toCardinality: "zero-or-more",
          identifying: false,
          label: "places",
        },
      ],
    },
  });
  write(dir, draft(testsSha, { diagrams: er("src/app.ts") }));
  const lone = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(lone.status, 1);
  assert.match(
    lone.stderr,
    /^draft: diagrams\.deployment: only with deployment notes; add them or leave the diagram out$/m,
  );
  const notes = "Run the migration first.";
  write(dir, draft(testsSha, { deployment: notes, diagrams: er("db/missing.sql") }));
  const bad = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^draft: diagrams\.deployment\.entities\[0\]\.source\.file: /m);
  write(dir, draft(testsSha, { deployment: notes, diagrams: er("src/app.ts") }));
  const ok = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(ok.status, 0, ok.stderr);
  const out = JSON.parse(ok.stdout);
  const md = readFileSync(out.files[1], "utf8");
  assert.ok(md.includes(`## Migrations and deployment\n\n${notes}\n\n\`\`\`mermaid\nerDiagram\n`));
  assert.ok(out.chat.includes("Migrations and deployment (diagram)"));
  // the 4.6 refund-untested failure: a SQL type as the migration writes it
  assert.ok(md.includes("DECIMAL(12,2) amount"));
});

test("a draft without an approach is exit 1, naming it", () => {
  const { dir, testsSha } = repo();
  const { approach: _approach, ...noApproach } = draft(testsSha);
  write(dir, noApproach);
  const r = run(["--draft", DRAFT, "--branch"], dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^draft: .*approach/m);
  assert.ok(existsSync(join(dir, DRAFT)));
});

function exit2(args: string[], cwd: string, pattern: RegExp) {
  const r = run(args, cwd);
  assert.equal(r.status, 2, r.stderr);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, pattern);
}

test("exit 2: options, paths, config and targets", () => {
  const { dir, testsSha } = repo();
  write(dir, draft(testsSha));
  exit2(["--nope"], dir, /^mr: /);
  exit2(["--branch"], dir, /^mr: --draft is required\n$/);
  exit2(["--draft", DRAFT, "--worktree", "--branch"], dir, /^mr: /);
  exit2(["--draft", ".tars/drafts/absent.json", "--branch"], dir, /^mr: draft not found: /);
  write(dir, draft(testsSha), ".tars/other.json");
  exit2(["--draft", ".tars/other.json", "--branch"], dir, /^mr: the draft must be inside /);
  exit2(
    ["--draft", DRAFT, "--project", join(dir, "absent")],
    dir,
    /^mr: --project is not a directory: /,
  );
  assert.ok(existsSync(join(dir, DRAFT)));

  sh(dir, "checkout", "-q", "main");
  exit2(["--draft", DRAFT, "--branch"], dir, /^mr: the target has no changes: main\n$/);
  sh(dir, "checkout", "-q", "--detach");
  exit2(["--draft", DRAFT, "--branch"], dir, /^mr: target: HEAD is detached/);
  assert.ok(existsSync(join(dir, DRAFT)));
});

test("exit 2: an invalid config, and a folder that is not a repository", () => {
  const { dir, testsSha } = repo();
  write(dir, draft(testsSha));
  put(dir, ".tars/config.yml", "voice:\n  humor: 150\n");
  exit2(["--draft", DRAFT, "--branch"], dir, /^mr: invalid config; \/tars shows the problems\n$/);
  const plain = realpathSync(mkdtempSync(join(tmpdir(), "tars-mr-")));
  write(plain, draft(testsSha));
  exit2(["--draft", DRAFT, "--branch"], plain, /^mr: target: not a git repository: /);
});
