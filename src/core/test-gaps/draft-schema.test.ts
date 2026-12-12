import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateTestGapsDraft } from "./validate.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;

const draftSchema = JSON.parse(readFileSync("schemas/test-gaps-draft.v1.json", "utf8")) as Json;
const savedSchema = JSON.parse(readFileSync("schemas/test-gaps.v1.json", "utf8")) as Json;
const reviewDraft = JSON.parse(readFileSync("schemas/review-draft.v1.json", "utf8")) as Json;

const blank = (v: Json): Json =>
  JSON.parse(JSON.stringify(v, (k, x) => (k === "description" ? "" : x)));

/** The example of the guidelines (architecture.md § Test gaps). */
function example(): Json {
  const text = readFileSync("docs/guidelines/architecture.md", "utf8");
  const json = /```json\n(\{\n {2}"headline"[\s\S]*?\n\})\n```/.exec(text)?.[1];
  assert.ok(json, "no draft example in architecture.md");
  return JSON.parse(json);
}

const valid = (): Json => ({
  headline: "Expired coupons have no tests.",
  gaps: [
    {
      risk: "high",
      title: "Expired coupons are still applied",
      detail: "d",
      location: { file: "src/Discount.java", startLine: 1, endLine: 2 },
      evidence: "e",
      existing: [],
      tests: [{ name: "t", kind: "unit", file: "src/DiscountTest.java", checks: "c" }],
    },
  ],
});

const messages = (doc: unknown) => validateTestGapsDraft(doc).map((p) => `${p.path}: ${p.message}`);

test("the example in the guidelines is a valid draft", () => {
  assert.deepEqual(messages(example()), []);
});

test("a draft gap is the saved gap without id and changed", () => {
  const expected = structuredClone(savedSchema.$defs.gap) as Json;
  delete expected.properties.id;
  delete expected.properties.changed;
  expected.required = expected.required.filter((k: string) => k !== "id" && k !== "changed");
  assert.deepEqual(draftSchema.properties.gaps.items, expected);
  for (const def of ["relPath", "existingTest", "suggestedTest"]) {
    assert.deepEqual(draftSchema.$defs[def], savedSchema.$defs[def], def);
  }
});

test("the headline and the not-reached list are the saved report's and the review draft's", () => {
  assert.deepEqual(
    draftSchema.properties.headline,
    savedSchema.properties.summary.properties.headline,
  );
  assert.deepEqual(
    blank(draftSchema.properties.notReviewed),
    blank(reviewDraft.properties.notReviewed),
  );
});

test("a valid draft; no gaps; with not-reached files", () => {
  assert.deepEqual(messages(valid()), []);
  assert.deepEqual(messages({ headline: "Nothing to add.", gaps: [] }), []);
  const d = valid();
  d.notReviewed = [{ path: "src/late.ts", reason: "not-reached", detail: "ran out" }];
  assert.deepEqual(messages(d), []);
});

function rejects(label: string, change: (d: Json) => void, pattern: RegExp) {
  test(`rejected: ${label}`, () => {
    const d = valid();
    change(d);
    const found = messages(d);
    assert.ok(
      found.some((m) => pattern.test(m)),
      `${pattern} not in ${JSON.stringify(found)}`,
    );
  });
}

rejects("an id", (d) => (d.gaps[0].id = "G1"), /unknown key: id/);
rejects("a changed", (d) => (d.gaps[0].changed = true), /unknown key: changed/);
rejects("no headline", (d) => delete d.headline, /missing key: headline/);
rejects("no gaps key", (d) => delete d.gaps, /missing key: gaps/);
rejects("an unknown key", (d) => (d.extra = 1), /unknown key: extra/);
rejects("a gap with no tests", (d) => (d.gaps[0].tests = []), /tests/);
rejects("no existing key", (d) => delete d.gaps[0].existing, /missing key: existing/);
rejects(
  "a not-reached entry with an unknown key",
  (d) => (d.notReviewed = [{ path: "a.ts", reason: "not-reached", extra: 1 }]),
  /unknown key: extra/,
);
rejects("a side in a location", (d) => (d.gaps[0].location.side = "new"), /unknown key: side/);
