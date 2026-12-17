import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Diagram } from "../diagram/types.ts";
import { checkMrDraft, isPlaceholder, TITLE_MAX } from "./check.ts";
import { component, er, sequence } from "./diagram-data.ts";
import { draft, SHA_A, SHA_B, target } from "./test-data.ts";

const check = (d = draft(), t = target(), title = "ABC-123 feat: Add login form") =>
  checkMrDraft(d, t, title).map((p) => `${p.path}: ${p.message}`);

test("a good draft has no problems", () => {
  assert.deepEqual(check(), []);
});

test("a start file and a test file must be changed files of the target", () => {
  const d = draft({
    reviewerGuide: { start: [{ file: "src/other.ts", note: "n" }], focus: [] },
    testing: { evidence: [{ kind: "test-file", file: "src/other.test.ts", note: "n" }] },
  });
  assert.deepEqual(check(d), [
    "reviewerGuide.start[0].file: not a changed file of the target: src/other.ts",
    "testing.evidence[0].file: not a changed file of the target: src/other.test.ts",
  ]);
});

test("a skip file must be a changed file of the target, and not also a start file", () => {
  const d = draft({
    reviewerGuide: {
      start: [{ file: "src/app.ts", note: "n" }],
      skip: [
        { file: "src/renamed.ts", note: "a rename" },
        { file: "dist/bundle.js", note: "built" },
        { file: "src/app.ts", note: "wiring" },
      ],
      focus: [],
    },
  });
  assert.deepEqual(check(d), [
    "reviewerGuide.skip[1].file: not a changed file of the target: dist/bundle.js",
    "reviewerGuide.skip[2].file: also in reviewerGuide.start: src/app.ts",
  ]);
});

test("diagrams: a sequence or component, a before of the same kind, at most 10 parts", () => {
  assert.deepEqual(check(draft({ diagrams: { approach: sequence() } })), []);
  assert.deepEqual(check(draft({ diagrams: { approach: component(), before: component() } })), []);
  const vector = (name: string): Diagram =>
    JSON.parse(readFileSync(`src/core/diagram/vectors/${name}.json`, "utf8")) as Diagram;
  assert.deepEqual(check(draft({ diagrams: { approach: vector("er") } })), [
    "diagrams.approach.kind: a description's diagram is a sequence or component diagram, not er",
  ]);
  assert.deepEqual(check(draft({ diagrams: { approach: vector("c4-context") } })), [
    "diagrams.approach.kind: a description's diagram is a sequence or component diagram, not c4",
  ]);
  assert.deepEqual(check(draft({ diagrams: { approach: sequence(), before: component() } })), [
    "diagrams.before.kind: the before diagram is a sequence diagram, like the approach's, not component",
  ]);
  const many = sequence({
    participants: Array.from({ length: 11 }, (_, i) => ({ id: `p${i}`, label: `P${i}` })),
    steps: [],
  });
  assert.deepEqual(check(draft({ diagrams: { approach: many } })), [
    "diagrams.approach: 11 parts; at most 10",
  ]);
  const unknown = sequence({
    steps: [{ message: { from: "ui", to: "ghost", text: "x", style: "call" } }],
  });
  const found = check(draft({ diagrams: { approach: unknown } }));
  assert.ok(
    found.length > 0 && found.every((p) => p.startsWith("diagrams.approach.")),
    found.join("\n"),
  );
  // the part limits of both come before the inner checks of either
  const both = check(draft({ diagrams: { approach: unknown, before: many } }));
  assert.equal(both[0], "diagrams.before: 11 parts; at most 10");
  assert.ok(
    both.slice(1).every((p) => p.startsWith("diagrams.approach.")),
    both.join("\n"),
  );
});

test("a deployment diagram: er only, only with deployment notes, at most 10 tables", () => {
  const notes = "Run the migration first.";
  assert.deepEqual(check(draft({ deployment: notes, diagrams: { deployment: er() } })), []);
  assert.deepEqual(
    check(draft({ deployment: notes, diagrams: { approach: sequence(), deployment: er() } })),
    [],
  );
  // another kind is refused and not looked into
  const wide = sequence({
    participants: Array.from({ length: 11 }, (_, i) => ({ id: `p${i}`, label: `P${i}` })),
    steps: [],
  });
  assert.deepEqual(check(draft({ deployment: notes, diagrams: { deployment: wide } })), [
    "diagrams.deployment.kind: the deployment diagram is an er diagram, not sequence",
  ]);
  assert.deepEqual(check(draft({ diagrams: { deployment: er() } })), [
    "diagrams.deployment: only with deployment notes; add them or leave the diagram out",
  ]);
  const tables = er({
    entities: Array.from({ length: 11 }, (_, i) => ({
      id: `t${i}`,
      label: `t${i}`,
      attributes: [],
    })),
    relationships: [],
  });
  assert.deepEqual(check(draft({ deployment: notes, diagrams: { deployment: tables } })), [
    "diagrams.deployment: 11 parts; at most 10",
  ]);
  const ghost = er({
    relationships: [{ ...er().relationships[0]!, to: "ghost" }],
  });
  const found = check(draft({ deployment: notes, diagrams: { deployment: ghost } }));
  assert.ok(
    found.length > 0 && found.every((p) => p.startsWith("diagrams.deployment.")),
    found.join("\n"),
  );
  // the approach's part limit comes before the deployment's
  assert.deepEqual(
    check(draft({ deployment: notes, diagrams: { approach: wide, deployment: tables } })),
    ["diagrams.approach: 11 parts; at most 10", "diagrams.deployment: 11 parts; at most 10"],
  );
});

test("a draft without changes has no problems", () => {
  const { changes: _changes, ...rest } = draft();
  assert.deepEqual(check(rest), []);
});

test("a deleted file and a renamed file are accepted by the path the target lists", () => {
  const d = draft({
    reviewerGuide: {
      start: [
        { file: "src/gone.ts", note: "removed" },
        { file: "src/renamed.ts", note: "moved" },
      ],
      focus: [],
    },
  });
  assert.deepEqual(check(d), []);
  const old = draft({ reviewerGuide: { start: [{ file: "src/prev.ts", note: "n" }], focus: [] } });
  assert.equal(check(old).length, 1);
});

const ev = (sha: string) => draft({ testing: { evidence: [{ kind: "commit", sha, note: "n" }] } });

test("a commit prefix must name a commit of the target", () => {
  assert.deepEqual(check(ev(SHA_A.slice(0, 7))), []);
  assert.deepEqual(check(ev(SHA_A)), []);
  assert.deepEqual(check(ev("abcdef0")), [
    "testing.evidence[0].sha: not a commit of the target: abcdef0",
  ]);
});

test("a prefix shared by two commits is refused", () => {
  assert.equal(SHA_A.slice(0, 6), SHA_B.slice(0, 6));
  assert.deepEqual(check(ev(SHA_A.slice(0, 6))), [
    `testing.evidence[0].sha: matches several commits of the target: ${SHA_A.slice(0, 6)}`,
  ]);
});

test("a working tree has no commits", () => {
  const wt = target({ kind: "worktree", commits: [] });
  assert.deepEqual(check(draft(), wt), [
    `testing.evidence[1].sha: not a commit of the target: ${SHA_A.slice(0, 7)} (the working tree has no commits)`,
  ]);
});

test("placeholders: every spelling, in every kind of text field", () => {
  for (const text of ["N/A", "n/a.", " None ", "TBD", "-", "Not applicable", "na", "NONE."]) {
    assert.ok(isPlaceholder(text), text);
  }
  for (const text of [
    "None of the callers changed.",
    "Not applicable to batch jobs",
    "n/a-ish",
    "",
    "TBD later",
  ]) {
    assert.ok(!isPlaceholder(text), text);
  }
});

test("placeholders are refused wherever they stand", () => {
  const d = draft({
    summary: "N/A",
    approach: "none",
    changes: [{ area: "Login", items: ["ok", "None"] }],
    reviewerGuide: {
      start: [{ file: "src/app.ts", note: "TBD" }],
      skip: [{ file: "src/renamed.ts", note: "n/a" }],
      focus: ["-"],
      questions: ["None."],
    },
    knownIssues: ["tbd"],
    testing: { evidence: [], notes: "n/a" },
    risk: { level: "low", reason: "none", rollback: "N/A." },
    deployment: "Not applicable",
    screenshots: ["tbd"],
  });
  assert.deepEqual(
    checkMrDraft(d, target(), "t").map((p) => p.path),
    [
      "summary",
      "approach",
      "changes[0].items[1]",
      "reviewerGuide.start[0].note",
      "reviewerGuide.skip[0].note",
      "reviewerGuide.focus[0]",
      "reviewerGuide.questions[0]",
      "knownIssues[0]",
      "testing.notes",
      "risk.reason",
      "risk.rollback",
      "deployment",
      "screenshots[0]",
    ],
  );
  assert.deepEqual(check(draft({ summary: "N/A" })), [
    'summary: leave the section out instead of writing "N/A"',
  ]);
});

test("the title limit counts the key the script adds", () => {
  assert.deepEqual(check(draft(), target(), "x".repeat(TITLE_MAX)), []);
  assert.deepEqual(check(draft(), target(), "x".repeat(TITLE_MAX + 1)), [
    `title.summary: the title is ${TITLE_MAX + 1} characters with the key; the limit is ${TITLE_MAX}`,
  ]);
});
