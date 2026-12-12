import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildDiagramFile, type DiagramDraft } from "./draft.ts";
import { validateDiagramFile } from "./validate.ts";

const diagram = JSON.parse(readFileSync("src/core/diagram/file-vectors/er.json", "utf8")).diagram;
const draft = (): DiagramDraft => ({ subject: "the orders tables", diagram });
const NOW = new Date(2026, 11, 12, 10, 0, 5);

test("the file has the script's keys and the draft's, unchanged", () => {
  const file = buildDiagramFile({ draft: draft(), warnings: ["w1"], version: "0.3.0", now: NOW });
  assert.deepEqual(Object.keys(file), [
    "schemaVersion",
    "tool",
    "createdAt",
    "subject",
    "diagram",
    "sources",
    "warnings",
  ]);
  assert.equal(file.schemaVersion, "1.0");
  assert.deepEqual(file.tool, { name: "tars", version: "0.3.0" });
  assert.equal(file.subject, "the orders tables");
  assert.deepEqual(file.diagram, diagram);
  assert.deepEqual(file.warnings, ["w1"]);
});

test("createdAt is local time with its zone offset, as the review's", () => {
  const { createdAt } = buildDiagramFile({ draft: draft(), warnings: [], version: "1", now: NOW });
  assert.match(createdAt, /^2026-12-12T10:00:05[+-]\d\d:\d\d$/);
});

test("sources are the cited files, once each, sorted", () => {
  const file = buildDiagramFile({ draft: draft(), warnings: [], version: "1", now: NOW });
  assert.deepEqual(file.sources, ["db/lines.sql", "db/schema.sql"]);
});

test("the built file passes its schema", () => {
  const file = buildDiagramFile({ draft: draft(), warnings: [], version: "0.3.0", now: NOW });
  assert.deepEqual(validateDiagramFile(file), []);
});
