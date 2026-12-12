import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import { RISKS, TEST_GAPS_SCHEMA_VERSION, TEST_KINDS } from "./types.ts";

// Test documents are edited freely by path, so they are not typed.
// biome-ignore lint/suspicious/noExplicitAny: see above
type Json = Record<string, any>;

const schema = JSON.parse(readFileSync("schemas/test-gaps.v1.json", "utf8")) as Json;
const reviewSchema = JSON.parse(readFileSync("schemas/review.v1.json", "utf8")) as Json;
const ajv = new Ajv2020({ strict: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const validate = ajv.compile(schema);

const vector = (name: string): Json =>
  JSON.parse(readFileSync(`src/core/test-gaps/vectors/${name}.json`, "utf8"));

const problems = (doc: unknown) =>
  validate(doc) ? [] : (validate.errors ?? []).map((e) => `${e.instancePath} ${e.message}`);

const blank = (v: Json): Json =>
  JSON.parse(JSON.stringify(v, (k, x) => (k === "description" ? "" : x)));

for (const name of ["full", "empty", "worst"]) {
  test(`vector ${name} validates`, () => {
    assert.deepEqual(problems(vector(name)), []);
  });
}

test("the version in the schema, the types and the vectors agree", () => {
  assert.equal(schema["x-schemaVersion"], TEST_GAPS_SCHEMA_VERSION);
  assert.equal(vector("full").schemaVersion, TEST_GAPS_SCHEMA_VERSION);
});

test("the enums match the types", () => {
  assert.deepEqual(schema.$defs.gap.properties.risk.enum, [...RISKS]);
  assert.deepEqual(schema.$defs.suggestedTest.properties.kind.enum, [...TEST_KINDS]);
  assert.deepEqual(Object.keys(schema.properties.summary.properties.counts.properties), [...RISKS]);
});

test("target, context, not-reviewed and the path definitions are the review's", () => {
  for (const key of ["target", "createdAt", "warnings", "tool"]) {
    assert.deepEqual(blank(schema.properties[key]), blank(reviewSchema.properties[key]), key);
  }
  assert.deepEqual(blank(schema.properties.context), blank(reviewSchema.properties.context));
  assert.deepEqual(
    blank(schema.properties.coverage.properties),
    blank(reviewSchema.properties.coverage.properties),
  );
  for (const def of ["sha", "relPath", "changedFile", "source"]) {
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

rejects("a missing top-level key", (r) => delete r.gaps);
rejects("an extra top-level key", (r) => {
  r.verdict = "ok";
});
rejects("an extra key in a gap", (r) => {
  r.gaps[0].extra = 1;
});
rejects("an extra key in a location", (r) => {
  r.gaps[0].location.extra = 1;
});
rejects("a side in a location", (r) => {
  r.gaps[0].location.side = "new";
});
rejects("an extra key in an existing test", (r) => {
  r.gaps[0].existing[0].extra = 1;
});
rejects("an extra key in a suggested test", (r) => {
  r.gaps[0].tests[0].extra = 1;
});
rejects("startLine without endLine", (r) => delete r.gaps[0].location.endLine);
rejects("endLine without startLine", (r) => delete r.gaps[0].location.startLine);
rejects("line 0", (r) => {
  r.gaps[0].location.startLine = 0;
});
rejects("a gap with no tests", (r) => {
  r.gaps[0].tests = [];
});
rejects("a gap with six tests", (r) => {
  r.gaps[0].tests = Array.from({ length: 6 }, () => r.gaps[0].tests[0]);
});
rejects("six existing tests", (r) => {
  r.gaps[0].existing = Array.from({ length: 6 }, () => ({ file: "a.test.ts", note: "n" }));
});
rejects("a kind of e2e", (r) => {
  r.gaps[0].tests[0].kind = "e2e";
});
rejects("a risk of blocker", (r) => {
  r.gaps[0].risk = "blocker";
});
rejects("an id F1", (r) => {
  r.gaps[0].id = "F1";
});
rejects("an id G0", (r) => {
  r.gaps[0].id = "G0";
});
rejects("an empty title", (r) => {
  r.gaps[0].title = "";
});
rejects("a title of 121 characters", (r) => {
  r.gaps[0].title = "x".repeat(121);
});
rejects("a multi-line title", (r) => {
  r.gaps[0].title = "a\nb";
});
rejects("a multi-line headline", (r) => {
  r.summary.headline = "a\nb";
});
rejects("checks over 1000 characters", (r) => {
  r.gaps[0].tests[0].checks = "x".repeat(1001);
});
rejects("empty code", (r) => {
  r.gaps[0].tests[0].code = "";
});
rejects("a path with ..", (r) => {
  r.gaps[0].location.file = "../secret";
});
rejects("a leading slash", (r) => {
  r.gaps[0].tests[0].file = "/etc/x";
});
rejects("counts without low", (r) => delete r.summary.counts.low);
rejects("counts with blocker", (r) => {
  r.summary.counts.blocker = 0;
});
rejects("a changed that is not a boolean", (r) => {
  r.gaps[0].changed = "yes";
});
rejects("schemaVersion 2.0", (r) => {
  r.schemaVersion = "2.0";
});

accepts("no gaps", (r) => {
  r.gaps = [];
  r.summary.counts = { high: 0, medium: 0, low: 0 };
});
accepts("a gap without lines", (r) => {
  delete r.gaps[0].location.startLine;
  delete r.gaps[0].location.endLine;
});
accepts("no existing tests", (r) => {
  r.gaps[0].existing = [];
});
accepts("a test without code", (r) => {
  delete r.gaps[0].tests[0].code;
});
accepts("schemaVersion 1.3", (r) => {
  r.schemaVersion = "1.3";
});
