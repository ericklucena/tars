import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { component, er, sequence } from "./diagram-data.ts";
import { draft } from "./test-data.ts";
import { validateMrDraft } from "./validate.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;

const draftSchema = JSON.parse(readFileSync("schemas/mr-draft.v2.json", "utf8")) as Json;
const mrSchema = JSON.parse(readFileSync("schemas/mr.v2.json", "utf8")) as Json;

test("the draft's model keys are the saved description's, apart from what the script writes", () => {
  const keys = [
    "summary",
    "approach",
    "changes",
    "reviewerGuide",
    "knownIssues",
    "diagrams",
    "risk",
    "deployment",
    "screenshots",
  ];
  for (const key of keys) {
    assert.deepEqual(draftSchema.properties[key], mrSchema.properties[key], key);
  }
  assert.deepEqual(draftSchema.$defs.relPath, mrSchema.$defs.relPath);
});

test("title: the saved title without its text", () => {
  const expected = structuredClone(mrSchema.properties.title) as Json;
  delete expected.properties.text;
  expected.required = ["type", "summary"];
  const actual = structuredClone(draftSchema.properties.title) as Json;
  delete expected.description;
  delete actual.description;
  assert.deepEqual(actual, expected);
});

test("testing: a commit is named by a prefix and has no subject", () => {
  const saved = mrSchema.properties.testing.properties.evidence.items.oneOf as Json[];
  const mine = draftSchema.properties.testing.properties.evidence.items.oneOf as Json[];
  const kind = (list: Json[], k: string): Json =>
    list.find((o) => o.properties.kind.const === k) as Json;
  assert.deepEqual(kind(mine, "test-file"), kind(saved, "test-file"));
  const commit = structuredClone(kind(saved, "commit"));
  delete commit.properties.subject;
  commit.required = ["kind", "sha", "note"];
  const actual = structuredClone(kind(mine, "commit"));
  commit.properties.sha = actual.properties.sha;
  delete commit.description;
  delete actual.description;
  assert.deepEqual(actual, commit);
  assert.equal(actual.properties.sha.pattern, "^[0-9a-f]{7,40}$");
  assert.deepEqual(
    draftSchema.properties.testing.properties.notes,
    mrSchema.properties.testing.properties.notes,
  );
});

test("the draft schema is 2.2 and its top level is as agreed", () => {
  assert.equal(draftSchema["x-schemaVersion"], "2.2");
  assert.deepEqual(draftSchema.required, [
    "title",
    "summary",
    "approach",
    "reviewerGuide",
    "testing",
    "risk",
  ]);
  assert.deepEqual(Object.keys(draftSchema.properties).sort(), [
    "approach",
    "changes",
    "deployment",
    "diagrams",
    "knownIssues",
    "reviewerGuide",
    "risk",
    "screenshots",
    "summary",
    "testing",
    "title",
  ]);
});

const problems = (doc: unknown) => validateMrDraft(doc).map((p) => `${p.path}: ${p.message}`);

test("a complete draft validates, with and without the optional sections", () => {
  assert.deepEqual(problems(draft()), []);
  assert.deepEqual(
    problems(
      draft({
        knownIssues: ["Retries are not covered."],
        reviewerGuide: {
          start: [{ file: "src/app.ts", note: "the login flow" }],
          skip: [{ file: "src/renamed.ts", note: "a rename" }],
          focus: [],
          questions: ["Is a per-request cache enough?"],
        },
        deployment: "Set `X` first.",
        screenshots: ["The form"],
        testing: { evidence: [], notes: "n" },
      }),
    ),
    [],
  );
});

function rejects(label: string, change: (d: Json) => void) {
  test(`rejected: ${label}`, () => {
    const d = structuredClone(draft()) as Json;
    change(d);
    assert.notDeepEqual(problems(d), [], label);
  });
}

rejects("a title text", (d) => {
  d.title.text = "feat: x";
});
rejects("a commit subject", (d) => {
  d.testing.evidence[1].subject = "x";
});
rejects("a 6-character sha", (d) => {
  d.testing.evidence[1].sha = "a1b2c3";
});
rejects("an upper-case sha", (d) => {
  d.testing.evidence[1].sha = "A1B2C3D";
});
rejects("a sha over 40 characters", (d) => {
  d.testing.evidence[1].sha = "a".repeat(41);
});
rejects("a key the script writes: target", (d) => {
  d.target = {};
});
rejects("a key the script writes: ticket", (d) => {
  d.ticket = null;
});
rejects("a key the script writes: warnings", (d) => {
  d.warnings = [];
});
rejects("a missing required key", (d) => {
  delete d.risk;
});
rejects("no approach", (d) => {
  delete d.approach;
});
rejects("an empty questions list", (d) => {
  d.reviewerGuide.questions = [];
});
rejects("four questions", (d) => {
  d.reviewerGuide.questions = ["a", "b", "c", "d"];
});
rejects("a question with a newline", (d) => {
  d.reviewerGuide.questions = ["a\nb"];
});
rejects("an empty known issues list", (d) => {
  d.knownIssues = [];
});
rejects("an empty skip list", (d) => {
  d.reviewerGuide.skip = [];
});
rejects("an empty diagrams object", (d) => {
  d.diagrams = {};
});
rejects("a before diagram without an approach one", (d) => {
  d.diagrams = { before: sequence() };
});
rejects("an unknown key in diagrams", (d) => {
  d.diagrams = { approach: sequence(), after: sequence() };
});

test("a diagram that breaks the diagram schema is refused under its key", () => {
  const { title: _title, ...noTitle } = sequence();
  const found = problems({ ...draft(), diagrams: { approach: noTitle } });
  assert.ok(found.length > 0);
  assert.ok(
    found.every((p) => p.startsWith("diagrams.approach")),
    found.join("\n"),
  );
});

test("a draft with an approach diagram, and with a before and after, validates", () => {
  assert.deepEqual(problems({ ...draft(), diagrams: { approach: sequence() } }), []);
  assert.deepEqual(
    problems({ ...draft(), diagrams: { approach: component(), before: component() } }),
    [],
  );
});

test("a deployment diagram alone validates, and one that breaks the diagram schema is refused", () => {
  assert.deepEqual(problems({ ...draft(), deployment: "d", diagrams: { deployment: er() } }), []);
  const { relationships: _r, ...noRelations } = er();
  const found = problems({ ...draft(), deployment: "d", diagrams: { deployment: noRelations } });
  assert.ok(found.length > 0);
  assert.ok(
    found.every((p) => p.startsWith("diagrams.deployment")),
    found.join("\n"),
  );
});

test("a draft without changes validates", () => {
  const d = structuredClone(draft()) as Json;
  delete d.changes;
  assert.deepEqual(problems(d), []);
});
rejects("an empty deployment", (d) => {
  d.deployment = "";
});
rejects("a path that leaves the project", (d) => {
  d.reviewerGuide.start[0].file = "../x";
});
