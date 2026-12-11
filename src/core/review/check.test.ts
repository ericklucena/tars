import assert from "node:assert/strict";
import { test } from "node:test";
import type { Resolved } from "../guidelines/types.ts";
import type { ChangedFile, Target } from "../target/resolve.ts";
import { checkDraft, type DraftProblem } from "./check.ts";
import type { Draft, DraftFinding } from "./draft.ts";
import type { NotReviewed } from "./types.ts";

const SECURITY = `# Security

## injection: Untrusted input never builds a query

- **Severity:** blocker
- **Look for:** concatenated SQL.

## secrets: No secrets in code

- **Severity:** major
- **Look for:** keys in code.
`;
const HOOKS = `# Hooks

## effect-deps: Effects list their dependencies

- **Severity:** major
- **Look for:** missing deps.
`;
const AGENTS = `# Guidelines

Never remove a public route in the same change
that stops serving it.

Keep functions short.
`;

const files: Record<string, string> = {
  "/p/AGENTS.md": AGENTS,
  "/t/baseline/security.md": SECURITY,
  "/t/baseline/general.md": "# General\n",
  "/t/baseline/correctness.md": "# C\n",
  "/t/react-vite/hooks.md": HOOKS,
};

const layers: Resolved["layers"] = [
  {
    layer: "project",
    sources: [
      { layer: "project", id: "AGENTS.md", path: "/p/AGENTS.md", bytes: 1, kind: "agents" },
    ],
  },
  {
    layer: "stack",
    sources: [
      {
        layer: "stack",
        id: "tars:profiles/react-vite/hooks.md",
        path: "/t/react-vite/hooks.md",
        bytes: 1,
        profile: "react-vite",
      },
    ],
  },
  {
    layer: "baseline",
    sources: ["security", "general", "correctness"].map((a) => ({
      layer: "baseline" as const,
      id: `tars:profiles/baseline/${a}.md`,
      path: `/t/baseline/${a}.md`,
      bytes: 1,
    })),
  },
];

const file = (path: string, over: Partial<ChangedFile> = {}): ChangedFile => ({
  path,
  status: "modified",
  additions: 1,
  deletions: 1,
  binary: false,
  ...over,
});

const target: Target = {
  root: "/p",
  kind: "branch",
  label: "x",
  branch: "x",
  refs: {
    base: "main",
    head: "x",
    baseSha: "1".repeat(40),
    startSha: null,
    headSha: "2".repeat(40),
  },
  commits: [],
  files: [
    file("src/a.ts"),
    file("src/new.ts", { status: "added" }),
    file("src/gone.ts", { status: "deleted" }),
    file("src/moved.ts", { status: "renamed", oldPath: "src/was.ts" }),
    file("img/logo.png", { binary: true }),
    file("src/skip.ts"),
  ],
  stats: { files: 6, additions: 6, deletions: 6 },
  warnings: [],
};

const finding = (over: Partial<DraftFinding> = {}): DraftFinding => ({
  severity: "major",
  area: "security",
  title: "t",
  detail: "d",
  location: { file: "src/a.ts", startLine: 3, endLine: 4, side: "new" },
  evidence: "e",
  confidence: "high",
  rule: "baseline/security#injection",
  ...over,
});

const draft = (findings: DraftFinding[], over: Partial<Draft> = {}): Draft => ({
  level: "standard",
  headline: "h",
  findings,
  dropped: 0,
  ...over,
});

async function problems(
  d: Draft,
  stacks: string[] = ["react-vite"],
  reads: string[] = [],
  scope: NotReviewed[] = [],
): Promise<DraftProblem[]> {
  return checkDraft(d, target, layers, stacks, scope, async (path) => {
    reads.push(path);
    const text = files[path];
    if (text === undefined) throw new Error("ENOENT");
    return text;
  });
}

const one = async (f: DraftFinding, over: Partial<Draft> = {}) =>
  (await problems(draft([f], over))).map((p) => `${p.path}: ${p.message}`);

test("a valid draft has no problems", async () => {
  assert.deepEqual(await problems(draft([finding()])), []);
});

test("an empty findings list has no problems", async () => {
  assert.deepEqual(await problems(draft([])), []);
});

test("startLine after endLine", async () => {
  const f = finding({ location: { file: "src/a.ts", startLine: 50, endLine: 42, side: "new" } });
  assert.deepEqual(await one(f), ["findings[0].location: startLine 50 is after endLine 42"]);
});

test("a file the target does not change", async () => {
  const f = finding({ location: { file: "src/x.ts" } });
  assert.deepEqual(await one(f), [
    "findings[0].location.file: src/x.ts is not changed by this target",
  ]);
});

test("a file listed as not reviewed", async () => {
  const f = finding({ location: { file: "src/skip.ts" } });
  const nr = [{ path: "src/skip.ts", reason: "not-reached" as const }];
  assert.deepEqual(await one(f, { notReviewed: nr }), [
    "findings[0].location.file: src/skip.ts is listed as not reviewed",
  ]);
});

test("lines on a binary file; a whole-file finding on it is fine", async () => {
  const lines = finding({
    location: { file: "img/logo.png", startLine: 1, endLine: 1, side: "new" },
  });
  assert.deepEqual(await one(lines), [
    "findings[0].location: img/logo.png is binary: remove the lines",
  ]);
  assert.deepEqual(await one(finding({ location: { file: "img/logo.png" } })), []);
});

test("side old on an added file, new on a deleted one", async () => {
  const added = finding({
    location: { file: "src/new.ts", startLine: 1, endLine: 1, side: "old" },
  });
  assert.deepEqual(await one(added), ["findings[0].location.side: src/new.ts is added: use new"]);
  const gone = finding({
    location: { file: "src/gone.ts", startLine: 1, endLine: 1, side: "new" },
  });
  assert.deepEqual(await one(gone), ["findings[0].location.side: src/gone.ts is deleted: use old"]);
});

test("a renamed file takes side old", async () => {
  const f = finding({ location: { file: "src/moved.ts", startLine: 1, endLine: 2, side: "old" } });
  assert.deepEqual(await one(f), []);
});

test("suggestion code needs lines on the new side", async () => {
  const whole = finding({ location: { file: "src/a.ts" }, suggestion: { text: "s", code: "c" } });
  assert.deepEqual(await one(whole), ["findings[0].suggestion.code: needs lines on the new side"]);
  const old = finding({
    location: { file: "src/a.ts", startLine: 1, endLine: 1, side: "old" },
    suggestion: { text: "s", code: "c" },
  });
  assert.deepEqual(await one(old), ["findings[0].suggestion.code: needs lines on the new side"]);
  assert.deepEqual(await one(finding({ suggestion: { text: "s", code: "c" } })), []);
  assert.deepEqual(await one(finding({ suggestion: { text: "s" } })), []);
});

test("a stack the project does not have", async () => {
  const f = finding({ rule: "java-spring/security#sql" });
  assert.deepEqual(await one(f), [
    "findings[0].rule: java-spring is not a stack of this project (stacks: react-vite)",
  ]);
  const none = await problems(draft([f]), []);
  assert.equal(none[0]?.message, "java-spring is not a stack of this project (stacks: none)");
});

test("a rule file that is not among the sources", async () => {
  const f = finding({ rule: "baseline/styles#x" });
  assert.deepEqual(await one(f), [
    "findings[0].rule: no rule file baseline/styles (files: security, general, correctness)",
  ]);
});

test("a rule id that is not in the file", async () => {
  const f = finding({ rule: "baseline/security#injection-x" });
  assert.deepEqual(await one(f), [
    "findings[0].rule: no rule injection-x in baseline/security (rules: injection, secrets)",
  ]);
});

test("a stack rule of a stack in effect, and baseline/general", async () => {
  assert.deepEqual(
    await one(finding({ area: "general", rule: "react-vite/hooks#effect-deps" })),
    [],
  );
  assert.deepEqual(await one(finding({ area: "general", rule: "baseline/general" })), []);
});

test("a project rule: the source must be a project source", async () => {
  const f = finding({ rule: "project:docs/x.md", ruleText: "x" });
  assert.deepEqual(await one(f), [
    "findings[0].rule: docs/x.md is not a project guideline source (sources: AGENTS.md)",
  ]);
  const bundled = finding({ rule: "project:tars:profiles/baseline/security.md", ruleText: "x" });
  assert.equal((await one(bundled)).length, 1);
});

test("ruleText: whitespace collapses, case is kept, a missing sentence is refused", async () => {
  const wrapped = finding({
    rule: "project:AGENTS.md",
    ruleText: "Never remove a public route in the same change that stops serving it.",
  });
  assert.deepEqual(await one(wrapped), []);
  const wrong = finding({ rule: "project:AGENTS.md", ruleText: "never remove a public route" });
  assert.deepEqual(await one(wrong), [
    "findings[0].ruleText: not found in AGENTS.md; quote the sentence exactly",
  ]);
});

test("quick reports blockers and majors only, and drops nothing", async () => {
  const minor = finding({ severity: "minor" });
  assert.deepEqual(await one(minor, { level: "quick" }), [
    "findings[0].severity: quick reports blockers and majors only (got minor)",
  ]);
  assert.deepEqual(await one(finding({ severity: "nit" }), { level: "quick" }), [
    "findings[0].severity: quick reports blockers and majors only (got nit)",
  ]);
  assert.deepEqual(await one(finding(), { level: "quick", dropped: 2 }), [
    "dropped: quick has no verification pass; use 0",
  ]);
  assert.deepEqual(await one(finding(), { level: "quick" }), []);
});

test("a reviewer only at deep", async () => {
  const f = finding({ reviewer: "security" });
  assert.deepEqual(await one(f), ["findings[0].reviewer: only deep reviews have reviewers"]);
  assert.deepEqual(await one(f, { level: "quick" }), [
    "findings[0].reviewer: only deep reviews have reviewers",
  ]);
  assert.deepEqual(await one(f, { level: "deep" }), []);
});

test("notReviewed: a path the target does not change, and a path listed twice", async () => {
  const nr = [
    { path: "src/zzz.ts", reason: "not-reached" as const },
    { path: "src/skip.ts", reason: "not-reached" as const },
    { path: "src/skip.ts", reason: "not-reached" as const },
  ];
  assert.deepEqual(
    (await problems(draft([], { notReviewed: nr }))).map((p) => `${p.path}: ${p.message}`),
    [
      "notReviewed[0].path: src/zzz.ts is not changed by this target",
      "notReviewed[2].path: src/skip.ts is listed twice",
    ],
  );
});

test("problems come in draft order, with the index of each finding", async () => {
  const list = [
    finding(),
    finding({ location: { file: "nope.ts" } }),
    finding({ rule: "baseline/security#zzz" }),
  ];
  const out = (await problems(draft(list))).map((p) => p.path);
  assert.deepEqual(out, ["findings[1].location.file", "findings[2].rule"]);
});

test("each source file is read once, however many findings cite it", async () => {
  const reads: string[] = [];
  const list = [finding(), finding(), finding({ rule: "baseline/security#secrets" })];
  await problems(draft(list), ["react-vite"], reads);
  assert.deepEqual(reads, ["/t/baseline/security.md"]);
});

test("a source that cannot be read is a problem, not a crash", async () => {
  const f = finding({ rule: "project:AGENTS.md", ruleText: "x" });
  const out = await checkDraft(draft([f]), target, layers, [], [], async () => {
    throw new Error("EACCES");
  });
  assert.equal(out[0]?.message, "not found in AGENTS.md; quote the sentence exactly");
  const g = await checkDraft(draft([finding()]), target, layers, [], [], async () => {
    throw new Error("EACCES");
  });
  assert.match(g[0]?.message ?? "", /^no rule injection in baseline\/security/);
});

const ignored: NotReviewed = { path: "src/skip.ts", reason: "ignored", detail: "**/skip.ts" };

test("a finding on a file the scope lists is refused", async () => {
  const f = finding({ location: { file: "src/skip.ts" } });
  const out = await problems(draft([f]), ["react-vite"], [], [ignored]);
  assert.deepEqual(out, [
    { path: "findings[0].location.file", message: "src/skip.ts is listed as not reviewed" },
  ]);
});

test("a draft entry the scope already lists is refused", async () => {
  const nr = [{ path: "src/skip.ts", reason: "not-reached" as const }];
  const out = await problems(draft([], { notReviewed: nr }), ["react-vite"], [], [ignored]);
  assert.deepEqual(out, [
    {
      path: "notReviewed[0].path",
      message: "src/skip.ts is already listed by the scope (ignored)",
    },
  ]);
});

test("a draft entry may only be not-reached", async () => {
  const nr = [{ path: "src/a.ts", reason: "ignored" as const }];
  assert.deepEqual(await problems(draft([], { notReviewed: nr })), [
    {
      path: "notReviewed[0].reason",
      message:
        "the scope lists ignored, binary and too-large files; only not-reached belongs in the draft",
    },
  ]);
});

test("a not-reached entry for a changed file the scope does not list is accepted", async () => {
  const nr = [{ path: "src/a.ts", reason: "not-reached" as const, detail: "chunk 2 of 2" }];
  assert.deepEqual(await problems(draft([], { notReviewed: nr })), []);
});

test("a not-reached file cannot carry a finding", async () => {
  const nr = [{ path: "src/a.ts", reason: "not-reached" as const }];
  const out = await problems(draft([finding()], { notReviewed: nr }));
  assert.deepEqual(
    out.map((p) => p.message),
    ["src/a.ts is listed as not reviewed"],
  );
});
