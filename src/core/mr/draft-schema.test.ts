import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { draft } from "./test-data.ts";
import { validateMrDraft } from "./validate.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;

const draftSchema = JSON.parse(readFileSync("schemas/mr-draft.v1.json", "utf8")) as Json;
const mrSchema = JSON.parse(readFileSync("schemas/mr.v1.json", "utf8")) as Json;

test("the draft's model keys are the saved description's, apart from what the script writes", () => {
  const keys = ["summary", "changes", "reviewerGuide", "risk", "deployment", "screenshots"];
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

test("the draft schema is 1.0 and its top level is as agreed", () => {
  assert.equal(draftSchema["x-schemaVersion"], "1.0");
  assert.deepEqual(draftSchema.required, [
    "title",
    "summary",
    "changes",
    "reviewerGuide",
    "testing",
    "risk",
  ]);
  assert.deepEqual(Object.keys(draftSchema.properties).sort(), [
    "changes",
    "deployment",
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
rejects("an empty deployment", (d) => {
  d.deployment = "";
});
rejects("a path that leaves the project", (d) => {
  d.reviewerGuide.start[0].file = "../x";
});
