import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateDraft } from "./validate.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;

const draftSchema = JSON.parse(readFileSync("schemas/review-draft.v1.json", "utf8")) as Json;
const reviewSchema = JSON.parse(readFileSync("schemas/review.v1.json", "utf8")) as Json;

test("a draft finding is the review finding without its id", () => {
  const expected = structuredClone(reviewSchema.$defs.finding) as Json;
  delete expected.properties.id;
  expected.required = expected.required.filter((k: string) => k !== "id");
  const actual = structuredClone(draftSchema.$defs.finding) as Json;
  // The model never writes the "before": the `review` script fills `suggestion.original` in, so
  // the draft schema has no such key (and refuses it).
  delete expected.properties.suggestion.properties.original;
  delete expected.properties.suggestion.dependentRequired;
  delete expected.description;
  delete actual.description;
  assert.deepEqual(actual, expected);
  for (const key of ["relPath", "severity"]) {
    assert.deepEqual(draftSchema.$defs[key], reviewSchema.$defs[key], key);
  }
});

test("the draft schema is 1.0 and its top level is as agreed", () => {
  assert.equal(draftSchema["x-schemaVersion"], "1.3");
  assert.equal(reviewSchema["x-schemaVersion"], "1.4");
  assert.deepEqual(draftSchema.required, ["level", "headline", "findings", "dropped"]);
  assert.deepEqual(Object.keys(draftSchema.properties).sort(), [
    "dropped",
    "findings",
    "headline",
    "level",
    "notReviewed",
    "ticketAlignment",
  ]);
  assert.deepEqual(draftSchema.properties.level, reviewSchema.properties.level);
  assert.deepEqual(
    draftSchema.properties.notReviewed.items,
    reviewSchema.properties.coverage.properties.notReviewed.items,
  );
});

test("the findings of the vectors, without ids, are valid in a draft", () => {
  for (const name of ["full", "standard", "quick-empty", "related"]) {
    const v = JSON.parse(readFileSync(`src/core/review/vectors/${name}.json`, "utf8")) as Json;
    const findings = v.findings.map(({ id: _id, ...f }: Json) => f);
    const draft = {
      level: v.level,
      headline: v.summary.headline,
      findings,
      dropped: v.verification.dropped,
      notReviewed: v.coverage.notReviewed,
    };
    assert.deepEqual(validateDraft(draft), [], name);
  }
});

test("related places are accepted in a draft, five at most", () => {
  const v = JSON.parse(readFileSync("src/core/review/vectors/related.json", "utf8")) as Json;
  const { id: _id, ...finding } = v.findings[0] as Json;
  const draft = (related: Json[]) => ({
    level: "standard",
    headline: "h",
    findings: [{ ...finding, related }],
    dropped: 0,
  });
  const place = { file: "a/B.java", evidence: "x" };
  assert.deepEqual(validateDraft(draft([place])), []);
  assert.equal(validateDraft(draft(Array(6).fill(place))).length > 0, true);
});

test("the draft's notReviewed description says only not-reached belongs there", () => {
  assert.match(draftSchema.properties.notReviewed.description, /not-reached/);
});

test("a finding with an id, or a draft with an unknown key, is refused", () => {
  const v = JSON.parse(readFileSync("src/core/review/vectors/standard.json", "utf8")) as Json;
  const withId = { level: "standard", headline: "h", findings: [v.findings[0]], dropped: 0 };
  assert.deepEqual(validateDraft(withId), [{ path: "findings[0]", message: "unknown key: id" }]);
  assert.deepEqual(
    validateDraft({ level: "standard", headline: "h", findings: [], dropped: 0, x: 1 }),
    [{ path: "", message: "unknown key: x" }],
  );
});

test("a draft with suggestion.original is refused: the review script writes it", () => {
  const v = JSON.parse(readFileSync("src/core/review/vectors/standard.json", "utf8")) as Json;
  const { id: _id, ...finding } = v.findings[0] as Json;
  const draft = {
    level: "standard",
    headline: "h",
    findings: [{ ...finding, suggestion: { text: "s", code: "c", original: "o" } }],
    dropped: 0,
  };
  const problems = validateDraft(draft);
  assert.equal(problems.length, 1);
  assert.equal(problems[0]?.path, "findings[0].suggestion");
  assert.match(problems[0]?.message ?? "", /unknown key: original/);
});

test("a draft mismatch is the review mismatch without its id, and they share their small types", () => {
  const expected = structuredClone(reviewSchema.$defs.mismatch) as Json;
  delete expected.properties.id;
  expected.required = expected.required.filter((k: string) => k !== "id");
  const actual = structuredClone(draftSchema.$defs.mismatch) as Json;
  delete expected.description;
  delete actual.description;
  assert.deepEqual(actual, expected);
  for (const key of ["comparedItem", "mismatchLocation", "relPath"]) {
    assert.deepEqual(draftSchema.$defs[key], reviewSchema.$defs[key], key);
  }
});

const aligned = (ticketAlignment: Json) => ({
  level: "deep",
  headline: "h",
  findings: [],
  dropped: 0,
  ticketAlignment,
});
const mismatch = { kind: "unmet", title: "t", detail: "d", criterion: "one" };

test("the draft's ticket alignment: skipped with a reason, or checked with compared and mismatches", () => {
  assert.deepEqual(validateDraft(aligned({ status: "skipped", reason: "No credentials." })), []);
  assert.deepEqual(
    validateDraft(aligned({ status: "checked", compared: ["one"], mismatches: [mismatch] })),
    [],
  );
  assert.deepEqual(
    validateDraft(aligned({ status: "checked", compared: ["one"], mismatches: [] })),
    [],
  );
});

test("the draft's ticket alignment: refused shapes", () => {
  const refused: Json[] = [
    { status: "not-run" },
    { status: "skipped" },
    { status: "skipped", reason: "r", compared: ["one"] },
    { status: "skipped", reason: "two\nlines" },
    { status: "checked" },
    { status: "checked", compared: [], mismatches: [] },
    { status: "checked", compared: ["one"] },
    { status: "checked", compared: ["one"], mismatches: [], reason: "r" },
    { status: "checked", compared: ["one", "one"], mismatches: [] },
    { status: "checked", compared: ["two\nlines"], mismatches: [] },
    { status: "checked", compared: ["x".repeat(301)], mismatches: [] },
    { status: "checked", compared: Array.from({ length: 11 }, (_, i) => `c${i}`), mismatches: [] },
    { status: "checked", compared: ["one"], mismatches: Array(11).fill(mismatch) },
    { status: "checked", compared: ["one"], mismatches: [{ ...mismatch, kind: "other" }] },
    { status: "checked", compared: ["one"], mismatches: [{ ...mismatch, id: "M1" }] },
    { status: "checked", compared: ["one"], mismatches: [{ ...mismatch, title: "" }] },
    { status: "checked", compared: ["one"], mismatches: [{ ...mismatch, title: "a\nb" }] },
    {
      status: "checked",
      compared: ["one"],
      mismatches: [{ ...mismatch, detail: "x".repeat(1001) }],
    },
    {
      status: "checked",
      compared: ["one"],
      mismatches: [{ ...mismatch, location: { file: "../x" } }],
    },
    {
      status: "checked",
      compared: ["one"],
      mismatches: [{ ...mismatch, location: { file: "a", startLine: 2 } }],
    },
    { status: "checked", compared: ["one"], mismatches: [], ticket: {} },
  ];
  for (const a of refused) {
    assert.notDeepEqual(validateDraft(aligned(a)), [], JSON.stringify(a));
  }
});
