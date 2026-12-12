import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DIAGRAM_FILE_SCHEMA_VERSION } from "./draft.ts";
import { validateDiagramDraft, validateDiagramFile } from "./validate.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;

const read = (path: string): Json => JSON.parse(readFileSync(path, "utf8"));
const draftSchema = read("schemas/diagram-draft.v1.json");
const fileSchema = read("schemas/diagram-file.v1.json");
const reviewSchema = read("schemas/review.v1.json");
const vector = (name: string): Json => read(`src/core/diagram/vectors/${name}.json`);
const fileVector = (name: string): Json => read(`src/core/diagram/file-vectors/${name}.json`);
const FILES = readdirSync("src/core/diagram/file-vectors").map((f) => f.replace(".json", ""));

const draftMessages = (doc: unknown) =>
  validateDiagramDraft(doc).map((p) => `${p.path}: ${p.message}`);
const fileMessages = (doc: unknown) =>
  validateDiagramFile(doc).map((p) => `${p.path}: ${p.message}`);

const blank = (v: Json): Json =>
  JSON.parse(JSON.stringify(v, (k, x) => (k === "description" ? "" : x)));

/** The example of the guidelines (architecture.md § Diagrams). */
function example(): Json {
  const text = readFileSync("docs/guidelines/architecture.md", "utf8");
  const json = /```json\n(\{\n {2}"subject"[\s\S]*?\n\})\n```/.exec(text)?.[1];
  assert.ok(json, "no draft example in architecture.md");
  return JSON.parse(json);
}

const draft = (): Json => ({ subject: "the health check", diagram: vector("sequence-minimal") });

test("the draft example in architecture.md is a valid draft", () => {
  assert.deepEqual(draftMessages(example()), []);
});

test("every file vector is a valid saved file, and every 3.8 vector a valid draft", () => {
  for (const name of FILES) assert.deepEqual(fileMessages(fileVector(name)), [], name);
  for (const name of ["sequence", "component", "c4-context", "c4-container", "er"]) {
    assert.deepEqual(draftMessages({ subject: "s", diagram: vector(name) }), [], name);
  }
});

test("the versions in the schemas and the code agree", () => {
  assert.equal(draftSchema["x-schemaVersion"], "1.0");
  assert.equal(fileSchema["x-schemaVersion"], DIAGRAM_FILE_SCHEMA_VERSION);
  for (const name of FILES)
    assert.equal(fileVector(name).schemaVersion, DIAGRAM_FILE_SCHEMA_VERSION);
});

test("tool, createdAt, warnings and the path definition are the review's", () => {
  for (const key of ["tool", "createdAt"]) {
    assert.deepEqual(fileSchema.properties[key], reviewSchema.properties[key], key);
  }
  assert.deepEqual(blank(fileSchema.properties.warnings), blank(reviewSchema.properties.warnings));
  assert.deepEqual(fileSchema.$defs.relPath, reviewSchema.$defs.relPath);
});

function rejectsDraft(label: string, change: (d: Json) => void) {
  test(`rejected draft: ${label}`, () => {
    const d = draft();
    change(d);
    assert.notDeepEqual(draftMessages(d), [], label);
  });
}

rejectsDraft("no subject", (d) => delete d.subject);
rejectsDraft("a subject with a line break", (d) => {
  d.subject = "a\nb";
});
rejectsDraft("an empty subject", (d) => {
  d.subject = "";
});
rejectsDraft("a subject of 201 characters", (d) => {
  d.subject = "x".repeat(201);
});
rejectsDraft("an unknown top-level key", (d) => {
  d.extra = 1;
});
rejectsDraft("no diagram", (d) => delete d.diagram);
rejectsDraft("a diagram that is not an object", (d) => {
  d.diagram = "sequence";
});
rejectsDraft("a diagram that is a list", (d) => {
  d.diagram = [];
});

test("a bad message style is one problem, with the diagram's path", () => {
  const d = { subject: "s", diagram: vector("sequence") };
  d.diagram.steps[1].message.style = "shout";
  assert.deepEqual(draftMessages(d), [
    "diagram.steps[1].message.style: must be one of call, reply, async (got shout)",
  ]);
});

test("problems of the draft and of the diagram come together, the draft's first", () => {
  const d = { subject: "a\nb", diagram: { ...vector("er"), extra: 1 } };
  assert.deepEqual(
    draftMessages(d).map((m) => m.split(":")[0]),
    ["subject", "diagram"],
  );
});

test("a diagram of an unknown kind is refused", () => {
  assert.notDeepEqual(draftMessages({ subject: "s", diagram: { kind: "gantt", title: "t" } }), []);
});

function rejectsFile(label: string, change: (f: Json) => void) {
  test(`rejected saved file: ${label}`, () => {
    const f = fileVector("er");
    change(f);
    assert.notDeepEqual(fileMessages(f), [], label);
  });
}

rejectsFile("no sources", (f) => delete f.sources);
rejectsFile("an extra key", (f) => {
  f.target = {};
});
rejectsFile("schemaVersion 2.0", (f) => {
  f.schemaVersion = "2.0";
});
rejectsFile("a repeated source", (f) => {
  f.sources = ["a.ts", "a.ts"];
});
rejectsFile("a source with ..", (f) => {
  f.sources = ["../a.ts"];
});
rejectsFile("a createdAt without a zone", (f) => {
  f.createdAt = "2026-12-12T10:00:00";
});
rejectsFile("a diagram with a bad key", (f) => {
  f.diagram.entities[0].extra = 1;
});
