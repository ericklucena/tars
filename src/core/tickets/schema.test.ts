import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TICKET_LIMITS, TICKET_SCHEMA_VERSION } from "./types.ts";
import { validateTicketRecord } from "./validate.ts";

// Test documents are edited freely by path, so they are not typed.
// biome-ignore lint/suspicious/noExplicitAny: see above
type Json = Record<string, any>;

const schema = JSON.parse(readFileSync("schemas/ticket.v1.json", "utf8")) as Json;
const vector = (name: string): Json =>
  JSON.parse(readFileSync(`src/core/tickets/vectors/${name}.json`, "utf8"));
const problems = (doc: unknown): string[] =>
  validateTicketRecord(doc).map((p) => `${p.path} ${p.message}`);

for (const name of ["full", "minimal", "truncated"]) {
  test(`vector ${name} validates`, () => {
    assert.deepEqual(problems(vector(name)), []);
  });
}

test("the version in the schema, the types and the vectors agree", () => {
  assert.equal(schema["x-schemaVersion"], TICKET_SCHEMA_VERSION);
  for (const name of ["full", "minimal", "truncated"]) {
    assert.equal(vector(name).schemaVersion, TICKET_SCHEMA_VERSION);
  }
});

test("the limits in the schema equal the code's", () => {
  const p = schema.properties;
  assert.equal(p.key.maxLength, TICKET_LIMITS.key);
  assert.equal(p.summary.maxLength, TICKET_LIMITS.summary);
  assert.equal(p.issueType.maxLength, TICKET_LIMITS.name);
  assert.equal(p.status.maxLength, TICKET_LIMITS.name);
  assert.equal(p.labels.maxItems, TICKET_LIMITS.labels);
  assert.equal(p.labels.items.maxLength, TICKET_LIMITS.label);
  assert.equal(p.description.maxLength, TICKET_LIMITS.description);
  assert.equal(p.acceptance.maxLength, TICKET_LIMITS.acceptance);
});

test("every property has a description and all but acceptance are required", () => {
  const walk = (node: Json, path: string): void => {
    for (const [key, value] of Object.entries<Json>(node.properties ?? {})) {
      assert.ok(value.description, `${path}${key} has no description`);
      walk(value, `${path}${key}.`);
    }
  };
  walk(schema, "");
  assert.deepEqual(
    [...schema.required].sort(),
    Object.keys(schema.properties)
      .filter((k) => k !== "acceptance")
      .sort(),
  );
});

test("a 1.0 record, with no acceptance, still validates", () => {
  const doc = vector("full");
  doc.schemaVersion = "1.0";
  delete doc.acceptance;
  assert.deepEqual(problems(doc), []);
});

const bad = (change: (doc: Json) => void): string[] => {
  const doc = vector("full");
  change(doc);
  return problems(doc);
};

test("a bad record is refused", () => {
  assert.notDeepEqual(
    bad((d) => {
      d.extra = 1;
    }),
    [],
  );
  assert.notDeepEqual(
    bad((d) => {
      delete d.status;
    }),
    [],
  );
  assert.notDeepEqual(
    bad((d) => {
      d.description = "a".repeat(6001);
    }),
    [],
  );
  assert.notDeepEqual(
    bad((d) => {
      d.labels = Array.from({ length: 21 }, (_, i) => `l${i}`);
    }),
    [],
  );
  assert.notDeepEqual(
    bad((d) => {
      d.url = "example.invalid/browse/ABC-123";
    }),
    [],
  );
  assert.notDeepEqual(
    bad((d) => {
      d.fetchedAt = "2026-12-18T10:30:00";
    }),
    [],
  );
  assert.notDeepEqual(
    bad((d) => {
      d.schemaVersion = "2.0";
    }),
    [],
  );
  assert.notDeepEqual(
    bad((d) => {
      d.tool.name = "other";
    }),
    [],
  );
});

test("a description of exactly 6000 characters is accepted", () => {
  assert.deepEqual(
    bad((d) => {
      d.description = "a".repeat(6000);
    }),
    [],
  );
});
