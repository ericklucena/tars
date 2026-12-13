import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildDiagramFile } from "../diagram/draft.ts";
import { buildDocumentFile, documentSources } from "./draft.ts";
import { validateDocumentFile } from "./validate.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;
const vector = (): Json =>
  JSON.parse(readFileSync("src/core/document/vectors/explanation.json", "utf8"));
const NOW = new Date(2026, 11, 12, 10, 0, 0);

test("sources come from the items and the diagram, once each, sorted", () => {
  assert.deepEqual(documentSources(vector().document), [
    "src/cart/cart.ts",
    "src/cart/page.ts",
    "src/cart/repository.ts",
    "src/cart/routes.ts",
    "src/cart/service.ts",
  ]);
});

test("a dependency without a source adds nothing", () => {
  const d = vector().document;
  d.dependencies = [{ name: "lib", text: "A library." }];
  d.entryPoints = [d.entryPoints[0]];
  d.gotchas = [];
  d.flow.diagram.participants = d.flow.diagram.participants.map((p: Json) => ({
    id: p.id,
    label: p.label,
  }));
  assert.deepEqual(documentSources(d), ["src/cart/service.ts"]);
});

test("the built file passes its schema and carries the draft and warnings", () => {
  const v = vector();
  const file = buildDocumentFile({
    draft: { subject: v.subject, document: v.document },
    warnings: ["w"],
    version: "0.3.0",
    now: NOW,
  });
  assert.deepEqual(validateDocumentFile(file), []);
  assert.deepEqual(file.warnings, ["w"]);
  assert.equal(file.subject, v.subject);
});

test("tool, createdAt and warnings equal the diagram file's for the same input", () => {
  const v = vector();
  const doc = buildDocumentFile({
    draft: { subject: "s", document: v.document },
    warnings: ["w"],
    version: "1.2.3",
    now: NOW,
  });
  const dia = buildDiagramFile({
    draft: { subject: "s", diagram: v.document.flow.diagram },
    warnings: ["w"],
    version: "1.2.3",
    now: NOW,
  });
  assert.deepEqual(
    [doc.tool, doc.createdAt, doc.warnings],
    [dia.tool, dia.createdAt, dia.warnings],
  );
});

test("a guide's sources come from every list and the diagram, once each, sorted", () => {
  const g = JSON.parse(readFileSync("src/core/document/vectors/onboarding.json", "utf8"));
  assert.deepEqual(documentSources(g.document), [
    "README.md",
    "package.json",
    "src/cart/page.ts",
    "src/cart/service.ts",
  ]);
});

test("a built guide passes its schema and says 1.2", () => {
  const g = JSON.parse(readFileSync("src/core/document/vectors/onboarding.json", "utf8"));
  const file = buildDocumentFile({
    draft: { subject: "shop-web", document: g.document },
    warnings: [],
    version: "0.3.0",
    now: NOW,
  });
  assert.deepEqual(validateDocumentFile(file), []);
  assert.equal(file.schemaVersion, "1.2");
  assert.deepEqual(file.sources, g.sources);
});

test("a brainstorm's sources are the files of its cited items, once each, sorted; version 1.2", () => {
  const g = JSON.parse(readFileSync("src/core/document/vectors/brainstorm.json", "utf8"));
  assert.deepEqual(documentSources(g.document), ["src/cart/service.ts", "src/cart/total.ts"]);
  const file = buildDocumentFile({
    draft: { subject: "coupons", document: g.document },
    warnings: [],
    version: "0.3.0",
    now: NOW,
  });
  assert.deepEqual(validateDocumentFile(file), []);
  assert.equal(file.schemaVersion, "1.2");
});
