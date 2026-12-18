import assert from "node:assert/strict";
import { test } from "node:test";
import type { Resolved } from "../guidelines/types.ts";
import type { ChangedFile, Target } from "../target/resolve.ts";
import { checkDraft, type DraftProblem } from "./check.ts";
import type { Draft, DraftFinding } from "./draft.ts";
import type { CodeSource, Hunk } from "./source.ts";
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

/** A source where every line of every file is in one hunk and every file says "e". */
const everywhere: CodeSource = {
  hunks: async () => [{ oldStart: 1, oldLines: 1000, newStart: 1, newLines: 1000 }],
  text: async () => `${"e\n".repeat(200)}`,
};

async function problems(
  d: Draft,
  stacks: string[] = ["react-vite"],
  reads: string[] = [],
  scope: NotReviewed[] = [],
  source: CodeSource = everywhere,
): Promise<DraftProblem[]> {
  return checkDraft(d, target, layers, stacks, scope, source, async (path) => {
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

test("no level saves a low confidence finding", async () => {
  const low = finding({ confidence: "low" });
  assert.deepEqual(await one(low, { level: "quick" }), [
    "findings[0].confidence: quick reports high or medium confidence only (got low)",
  ]);
  assert.deepEqual(await one(low, { level: "standard" }), [
    "findings[0].confidence: standard reports high or medium confidence only (got low)",
  ]);
  assert.deepEqual(
    await one(finding({ confidence: "low", reviewer: "security" }), { level: "deep" }),
    ["findings[0].confidence: deep reports high or medium confidence only (got low)"],
  );
});

test("deep findings name the specialist that raised them", async () => {
  assert.deepEqual(await one(finding(), { level: "deep" }), [
    "findings[0].reviewer: deep findings name the specialist that raised them",
  ]);
  assert.deepEqual(await one(finding({ reviewer: "security" }), { level: "deep" }), []);
});

test("quick: a low minor finding gets both lines, severity first", async () => {
  const f = finding({ severity: "minor", confidence: "low" });
  assert.deepEqual(await one(f, { level: "quick" }), [
    "findings[0].severity: quick reports blockers and majors only (got minor)",
    "findings[0].confidence: quick reports high or medium confidence only (got low)",
  ]);
});

test("standard accepts every severity at medium confidence, and a dropped count", async () => {
  for (const severity of ["blocker", "major", "minor", "nit"] as const) {
    const f = finding({ severity, confidence: "medium" });
    assert.deepEqual(await one(f, { level: "standard", dropped: 3 }), [], severity);
  }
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
  const out = await checkDraft(draft([f]), target, layers, [], [], everywhere, async () => {
    throw new Error("EACCES");
  });
  assert.equal(out[0]?.message, "not found in AGENTS.md; quote the sentence exactly");
  const g = await checkDraft(draft([finding()]), target, layers, [], [], everywhere, async () => {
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

const hunk = (
  newStart: number,
  newLines: number,
  oldStart = newStart,
  oldLines = newLines,
): Hunk => ({
  oldStart,
  oldLines,
  newStart,
  newLines,
});

/** A source with given hunks for every file, and texts by `side:path`; a missing one is null. */
function fake(hunks: Hunk[], texts: Record<string, string> = {}): CodeSource {
  return {
    hunks: async () => hunks,
    text: async (path, side) => texts[`${side}:${path}`] ?? null,
  };
}

const inFile = (text: string) => ({ "new:src/a.ts": text });
const COPY = "copy the code exactly, and write … where you leave something out";

const messages = async (f: DraftFinding, source: CodeSource, over: Partial<Draft> = {}) =>
  (await problems(draft([f], over), ["react-vite"], [], [], source)).map(
    (p) => `${p.path}: ${p.message}`,
  );

test("lines inside one hunk pass, the edges included", async () => {
  const source = fake([hunk(1, 5), hunk(10, 5)], inFile("e"));
  for (const [a, b] of [
    [1, 5],
    [3, 3],
    [10, 14],
  ] as const) {
    const f = finding({ location: { file: "src/a.ts", startLine: a, endLine: b, side: "new" } });
    assert.deepEqual(await messages(f, source), [], `${a}-${b}`);
  }
});

test("lines spanning two hunks, or outside every hunk, are refused with the hunk list", async () => {
  const source = fake([hunk(1, 5), hunk(10, 5)], inFile("e"));
  const span = finding({ location: { file: "src/a.ts", startLine: 4, endLine: 11, side: "new" } });
  assert.deepEqual(await messages(span, source), [
    "findings[0].location: lines 4–11 (new side) are not inside one hunk of src/a.ts (hunks: 1–5, 10–14); narrow the range, or drop the lines to make the finding about the whole file",
  ]);
  const out = finding({ location: { file: "src/a.ts", startLine: 20, endLine: 20, side: "new" } });
  assert.deepEqual(await messages(out, source), [
    "findings[0].location: line 20 (new side) is not inside one hunk of src/a.ts (hunks: 1–5, 10–14); narrow the range, or drop the lines to make the finding about the whole file",
  ]);
});

test("a side with no hunk says so; the old side uses the old numbers", async () => {
  const gone = fake([hunk(0, 0, 1, 3)], { "new:src/a.ts": "e", "old:src/a.ts": "e" });
  const onNew = finding({ location: { file: "src/a.ts", startLine: 1, endLine: 1, side: "new" } });
  assert.deepEqual(await messages(onNew, gone), [
    "findings[0].location: line 1 (new side) is not inside one hunk of src/a.ts (hunks: none on the new side); narrow the range, or drop the lines to make the finding about the whole file",
  ]);
  const onOld = finding({ location: { file: "src/a.ts", startLine: 1, endLine: 3, side: "old" } });
  assert.deepEqual(await messages(onOld, gone), []);
});

test("a whole-file finding needs no hunk", async () => {
  const f = finding({ location: { file: "src/a.ts" } });
  assert.deepEqual(await messages(f, fake([], inFile("e"))), []);
});

test("evidence is looked for on the side of the lines", async () => {
  const f = finding({
    location: { file: "src/a.ts", startLine: 1, endLine: 2, side: "old" },
    evidence: "old code",
  });
  const source = fake([hunk(1, 2)], {
    "new:src/a.ts": "something else",
    "old:src/a.ts": "an old code line",
  });
  assert.deepEqual(await messages(f, source), []);
  const missing = fake([hunk(1, 2)], { "new:src/a.ts": "old code", "old:src/a.ts": "other" });
  assert.deepEqual(await messages(f, missing), [
    `findings[0].evidence: not found in src/a.ts (old side): "old code"; ${COPY}`,
  ]);
});

test("evidence of a whole-file finding is looked for on the new side, a deleted file's on the old", async () => {
  const whole = finding({ location: { file: "src/a.ts" }, evidence: "needle" });
  assert.deepEqual(await messages(whole, fake([], inFile("a needle here"))), []);
  assert.deepEqual(await messages(whole, fake([], inFile("nothing"))), [
    `findings[0].evidence: not found in src/a.ts (new side): "needle"; ${COPY}`,
  ]);
  const deleted = finding({ location: { file: "src/gone.ts" }, evidence: "export const items" });
  const source = fake([], { "old:src/gone.ts": "export const items = 1;" });
  assert.deepEqual(await messages(deleted, source), []);
});

test("a binary file's whole-file finding skips the evidence check", async () => {
  const f = finding({ location: { file: "img/logo.png" }, evidence: "no text here" });
  assert.deepEqual(await messages(f, fake([], {})), []);
});

test("a file that cannot be read is a problem", async () => {
  const f = finding({ location: { file: "src/a.ts" } });
  assert.deepEqual(await messages(f, fake([], {})), [
    "findings[0].evidence: cannot read src/a.ts (new side)",
  ]);
});

test("the diff checks do not run when the location is already wrong", async () => {
  const boom: CodeSource = {
    hunks: async () => {
      throw new Error("hunks read");
    },
    text: async () => {
      throw new Error("text read");
    },
  };
  const f = finding({ location: { file: "src/nope.ts", startLine: 1, endLine: 1, side: "new" } });
  assert.deepEqual(await messages(f, boom), [
    "findings[0].location.file: src/nope.ts is not changed by this target",
  ]);
  const back = finding({ location: { file: "src/a.ts", startLine: 5, endLine: 2, side: "new" } });
  assert.deepEqual(await messages(back, boom), [
    "findings[0].location: startLine 5 is after endLine 2",
  ]);
});

test("a suggestion problem does not hide the diff checks", async () => {
  const f = finding({
    location: { file: "src/a.ts", startLine: 50, endLine: 50, side: "old" },
    suggestion: { text: "s", code: "c" },
  });
  const out = await messages(f, fake([hunk(1, 3)], { "old:src/a.ts": "e" }));
  assert.equal(out.length, 2);
  assert.match(out[0] ?? "", /suggestion\.code: needs lines/);
  assert.match(out[1] ?? "", /line 50 \(old side\) is not inside one hunk/);
});

const related = (over: Record<string, unknown> = {}) => ({
  file: "src/client.ts",
  startLine: 12,
  endLine: 12,
  evidence: 'fetch("/v1/items")',
  ...over,
});
const client = (text = `${"x\n".repeat(11)}  fetch("/v1/items");\n`) => ({
  ...inFile("e"),
  "new:src/client.ts": text,
});

test("a related place in a file the target does not change is accepted", async () => {
  const f = finding({
    related: [related(), related({ startLine: undefined, endLine: undefined })],
  });
  assert.deepEqual(await messages(f, fake([hunk(1, 100)], client())), []);
});

test("related: a missing file, lines out of order, past the end, evidence not there", async () => {
  const source = fake([hunk(1, 100)], client());
  const bad = async (r: Record<string, unknown>) =>
    messages(finding({ related: [related(r)] }), source);
  assert.deepEqual(await bad({ file: "src/x.ts" }), [
    "findings[0].related[0].file: src/x.ts does not exist in this version",
  ]);
  assert.deepEqual(await bad({ startLine: 50, endLine: 42 }), [
    "findings[0].related[0]: startLine 50 is after endLine 42",
  ]);
  assert.deepEqual(await bad({ startLine: 10, endLine: 13 }), [
    "findings[0].related[0]: endLine 13 is past the end of src/client.ts (12 lines)",
  ]);
  assert.deepEqual(await bad({ evidence: 'fetch("/v2/items")' }), [
    `findings[0].related[0].evidence: not found in src/client.ts: "fetch("/v2/items")"; ${COPY}`,
  ]);
});

test("related places are numbered by position", async () => {
  const f = finding({
    related: [related(), related({ file: "nope.ts" }), related({ evidence: "zzz" })],
  });
  const out = await messages(f, fake([hunk(1, 100)], client()));
  assert.equal(out.length, 2);
  assert.match(out[0] ?? "", /^findings\[0\]\.related\[1\]\.file: /);
  assert.match(out[1] ?? "", /^findings\[0\]\.related\[2\]\.evidence: /);
});

test("a related place is checked even when the main location is wrong", async () => {
  const f = finding({
    location: { file: "src/nope.ts" },
    related: [related({ file: "gone.ts" })],
  });
  const out = await messages(f, fake([], client()));
  assert.deepEqual(out, [
    "findings[0].location.file: src/nope.ts is not changed by this target",
    "findings[0].related[0].file: gone.ts does not exist in this version",
  ]);
});

test("the end of a file with no final newline counts its last line", async () => {
  const source = fake([hunk(1, 100)], { ...inFile("e"), "new:src/client.ts": "a\nb" });
  const f = finding({
    related: [{ file: "src/client.ts", startLine: 2, endLine: 2, evidence: "b" }],
  });
  assert.deepEqual(await messages(f, source), []);
});

const checked = (
  mismatches: NonNullable<Extract<Draft["ticketAlignment"], { status: "checked" }>["mismatches"]>,
  compared = ["A valid code reduces the total", "A code is used once"],
): Draft["ticketAlignment"] => ({ status: "checked", compared, mismatches });

const alignment = async (ticketAlignment: Draft["ticketAlignment"], over: Partial<Draft> = {}) =>
  (await problems(draft([], { level: "deep", ticketAlignment, ...over }))).map(
    (p) => `${p.path}: ${p.message}`,
  );

const unmet = {
  kind: "unmet" as const,
  title: "t",
  detail: "d",
  criterion: "A code is used once",
};

test("ticket alignment: a quick review has none, standard and deep may", async () => {
  const skipped = { status: "skipped" as const, reason: "no credentials" };
  assert.deepEqual(await alignment(skipped), []);
  assert.deepEqual(await alignment(skipped, { level: "standard" }), []);
  assert.deepEqual(await alignment(checked([]), { level: "standard" }), []);
  assert.deepEqual(await alignment(skipped, { level: "quick" }), [
    "ticketAlignment: a quick review does not check the ticket; leave it out",
  ]);
  assert.deepEqual(await alignment(checked([]), { level: "quick" }), [
    "ticketAlignment: a quick review does not check the ticket; leave it out",
  ]);
  assert.deepEqual(await alignment(undefined), []);
});

test("ticket alignment: a standard checked entry gets the same criterion and location checks", async () => {
  const out = await alignment(checked([{ ...unmet, criterion: "not compared" }]), {
    level: "standard",
  });
  assert.equal(out.length, 1);
  assert.match(out[0] as string, /criterion: must be one of ticketAlignment\.compared/);
});

test("ticket alignment: a valid checked entry has no problems", async () => {
  assert.deepEqual(await alignment(checked([])), []);
  assert.deepEqual(
    await alignment(
      checked([
        { ...unmet, location: { file: "src/a.ts", startLine: 3, endLine: 9 } },
        { kind: "partial", title: "t", detail: "d", criterion: "A valid code reduces the total" },
        { kind: "beyond", title: "t", detail: "d", location: { file: "src/new.ts" } },
      ]),
    ),
    [],
  );
});

test("ticket alignment: the criterion goes with unmet and partial and is one compared item", async () => {
  assert.deepEqual(await alignment(checked([{ ...unmet, criterion: "A code is used twice" }])), [
    "ticketAlignment.mismatches[0].criterion: must be one of ticketAlignment.compared, copied exactly",
  ]);
  assert.deepEqual(await alignment(checked([{ ...unmet, criterion: undefined }])), [
    "ticketAlignment.mismatches[0].criterion: a unmet mismatch names its criterion",
  ]);
  assert.deepEqual(await alignment(checked([{ kind: "partial", title: "t", detail: "d" }])), [
    "ticketAlignment.mismatches[0].criterion: a partial mismatch names its criterion",
  ]);
  assert.deepEqual(
    await alignment(
      checked([{ kind: "beyond", title: "t", detail: "d", criterion: "A code is used once" }]),
    ),
    ["ticketAlignment.mismatches[0].criterion: a beyond mismatch has no criterion"],
  );
});

test("ticket alignment: a location is a file of the new version with its lines inside it", async () => {
  const at = (location: { file: string; startLine?: number; endLine?: number }) =>
    alignment(checked([{ ...unmet, location }]));
  assert.deepEqual(await at({ file: "src/a.ts", startLine: 9, endLine: 3 }), [
    "ticketAlignment.mismatches[0].location: startLine 9 is after endLine 3",
  ]);
  assert.deepEqual(await at({ file: "src/a.ts", startLine: 190, endLine: 201 }), [
    "ticketAlignment.mismatches[0].location: endLine 201 is past the end of src/a.ts (200 lines)",
  ]);
  const gone: CodeSource = { ...everywhere, text: async () => null };
  const out = await problems(
    draft([], {
      level: "deep",
      ticketAlignment: checked([{ ...unmet, location: { file: "src/none.ts" } }]),
    }),
    ["react-vite"],
    [],
    [],
    gone,
  );
  assert.deepEqual(
    out.map((p) => `${p.path}: ${p.message}`),
    ["ticketAlignment.mismatches[0].location.file: src/none.ts does not exist in this version"],
  );
});
