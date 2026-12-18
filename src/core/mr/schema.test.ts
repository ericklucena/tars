import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import { MR_FORMS, MR_SCHEMA_VERSION, MR_TYPES, RISK_LEVELS } from "./types.ts";

// Test documents are edited freely by path, so they are not typed.
// biome-ignore lint/suspicious/noExplicitAny: see above
type Json = Record<string, any>;

const schema = JSON.parse(readFileSync("schemas/mr.v2.json", "utf8")) as Json;
const reviewSchema = JSON.parse(readFileSync("schemas/review.v1.json", "utf8")) as Json;
const ajv = new Ajv2020({ strict: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const validate = ajv.compile(schema);

const vector = (name: string): Json =>
  JSON.parse(readFileSync(`src/core/mr/vectors/${name}.json`, "utf8"));

const problems = (doc: unknown) =>
  validate(doc) ? [] : (validate.errors ?? []).map((e) => `${e.instancePath} ${e.message}`);

for (const name of ["full", "minimal", "worst", "short-ticket"]) {
  test(`vector ${name} validates`, () => {
    assert.deepEqual(problems(vector(name)), []);
  });
}

test("the version in the schema, the types and the vectors agree", () => {
  assert.equal(schema["x-schemaVersion"], MR_SCHEMA_VERSION);
  assert.equal(vector("full").schemaVersion, MR_SCHEMA_VERSION);
});

test("the enums match the types", () => {
  assert.deepEqual(schema.properties.title.properties.type.enum, [...MR_TYPES]);
  assert.deepEqual(schema.properties.risk.properties.level.enum, [...RISK_LEVELS]);
  assert.deepEqual(schema.properties.form.enum, [...MR_FORMS]);
});

test("target, the path and hash definitions are the review's", () => {
  assert.deepEqual(
    { ...schema.properties.target, description: "" },
    { ...reviewSchema.properties.target, description: "" },
  );
  for (const def of ["sha", "relPath", "changedFile"]) {
    assert.deepEqual(schema.$defs[def], reviewSchema.$defs[def], def);
  }
});

function rejects(label: string, change: (r: Json) => void, from = "full") {
  test(`rejected: ${label}`, () => {
    const r = vector(from);
    change(r);
    assert.notDeepEqual(problems(r), [], label);
  });
}

function accepts(label: string, change: (r: Json) => void, from = "full") {
  test(`accepted: ${label}`, () => {
    const r = vector(from);
    change(r);
    assert.deepEqual(problems(r), []);
  });
}

rejects("a ticket without a summary key", (r) => delete r.ticket.summary);
rejects("an empty ticket summary", (r) => {
  r.ticket.summary = "";
});
rejects("a ticket summary of 301 characters", (r) => {
  r.ticket.summary = "x".repeat(301);
});
accepts("a ticket summary of 300 characters", (r) => {
  r.ticket.summary = "x".repeat(300);
});
accepts("no ticket summary (null)", (r) => {
  r.ticket.summary = null;
});
rejects("a missing top-level key", (r) => delete r.risk);
rejects("an extra top-level key", (r) => {
  r.verdict = "ok";
});
rejects("an extra key in the title", (r) => {
  r.title.extra = 1;
});
rejects("an extra key in a change group", (r) => {
  r.changes[0].extra = 1;
});
rejects("an extra key in the risk", (r) => {
  r.risk.extra = 1;
});
rejects("an extra key in the ticket", (r) => {
  r.ticket.extra = 1;
});
rejects("an extra key in the review reference", (r) => {
  r.review.extra = 1;
});
rejects("an extra key in the testing block", (r) => {
  r.testing.extra = 1;
});
rejects("an empty summary", (r) => {
  r.summary = "";
});
rejects("an empty changes list", (r) => {
  r.changes = [];
});
rejects("no approach", (r) => {
  delete r.approach;
});
rejects("an empty approach", (r) => {
  r.approach = "";
});
rejects("an approach over 3000 characters", (r) => {
  r.approach = "x".repeat(3001);
});
rejects("an empty questions list", (r) => {
  r.reviewerGuide.questions = [];
});
rejects("four questions", (r) => {
  r.reviewerGuide.questions = ["a", "b", "c", "d"];
});
rejects("a question with a newline", (r) => {
  r.reviewerGuide.questions = ["a\nb"];
});
rejects("an empty known issues list", (r) => {
  r.knownIssues = [];
});
rejects("six known issues", (r) => {
  r.knownIssues = ["a", "b", "c", "d", "e", "f"];
});
rejects("an empty skip list", (r) => {
  r.reviewerGuide.skip = [];
});
rejects("a skip entry without a note", (r) => {
  r.reviewerGuide.skip = [{ file: "a.js" }];
});
rejects("a skip note over 100 characters", (r) => {
  r.reviewerGuide.skip = [{ file: "a.js", note: "x".repeat(101) }];
});
rejects("a skip path that leaves the project", (r) => {
  r.reviewerGuide.skip = [{ file: "../a.js", note: "n" }];
});
rejects("an empty diagrams object", (r) => {
  r.diagrams = {};
});
rejects("a before diagram without an approach one", (r) => {
  r.diagrams = { before: r.diagrams.approach };
});
rejects("no form", (r) => {
  delete r.form;
});
rejects("an unknown form", (r) => {
  r.form = "medium";
});
rejects("a schema version of 1.x", (r) => {
  r.schemaVersion = "1.1";
});
rejects("a group with no items", (r) => {
  r.changes[0].items = [];
});
rejects("eleven groups", (r) => {
  r.changes = Array.from({ length: 11 }, () => r.changes[0]);
});
rejects("no start file", (r) => {
  r.reviewerGuide.start = [];
});
rejects("six focus points", (r) => {
  r.reviewerGuide.focus = ["a", "b", "c", "d", "e", "f"];
});
rejects("an empty deployment", (r) => {
  r.deployment = "";
});
rejects("an empty screenshots list", (r) => {
  r.screenshots = [];
});
rejects("empty testing notes", (r) => {
  r.testing.notes = "";
});
rejects("a title summary with a newline", (r) => {
  r.title.summary = "a\nb";
});
rejects("a title summary over 100 characters", (r) => {
  r.title.summary = "x".repeat(101);
});
rejects("an unknown type", (r) => {
  r.title.type = "feature";
});
rejects("an unknown risk level", (r) => {
  r.risk.level = "critical";
});
rejects("a commit evidence item without a hash", (r) => {
  delete r.testing.evidence[1].sha;
});
rejects("a test-file evidence item with a hash", (r) => {
  r.testing.evidence[0].sha = "a".repeat(40);
});
rejects("a path that leaves the project", (r) => {
  r.reviewerGuide.start[0].file = "../secret";
});
rejects("a review reference without what it left open", (r) => {
  delete r.review.open;
});
rejects("a negative open count", (r) => {
  r.review.open.major = -1;
});
rejects("an extra key in what is open", (r) => {
  r.review.open.minor = 1;
});
rejects("a ticket without others", (r) => {
  delete r.ticket.others;
});
rejects("a ticket from somewhere else", (r) => {
  r.ticket.from = "jira";
});
rejects("a time without an offset", (r) => {
  r.createdAt = "2026-12-12T10:00:00";
});
rejects("a review level that does not exist", (r) => {
  r.review.level = "thorough";
});

accepts(
  "no evidence",
  (r) => {
    r.testing = { evidence: [] };
  },
  "full",
);
rejects("a commit evidence item without a subject", (r) => {
  delete r.testing.evidence[1].subject;
});
accepts("a commit evidence item with an empty subject", (r) => {
  r.testing.evidence[1].subject = "";
});
accepts("no ticket and no review", (r) => {
  r.ticket = null;
  r.review = null;
});
accepts("no optional section", (r) => {
  delete r.changes;
  delete r.knownIssues;
  delete r.diagrams;
  delete r.reviewerGuide.skip;
  delete r.reviewerGuide.questions;
  delete r.deployment;
  delete r.screenshots;
  delete r.testing.notes;
});
