import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateDocument, validateDocumentDraft, validateDocumentFile } from "./validate.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;
const file = (): Json =>
  JSON.parse(readFileSync("src/core/document/vectors/explanation.json", "utf8"));
const clone = (v: Json): Json => JSON.parse(JSON.stringify(v));
const text = (p: { path: string; message: string }[]) => p.map((x) => `${x.path}: ${x.message}`);

test("a known kind gives its own problems, not one set per kind", () => {
  const d = clone(file().document);
  d.title = "";
  const found = validateDocument(d);
  assert.ok(found.length > 0 && found.every((p) => !p.message.includes("oneOf")));
  assert.ok(text(found).every((m) => m.startsWith("title")));
});

test("an unknown kind gives the whole schema's problem", () => {
  assert.ok(validateDocument({ kind: "nope" }).length > 0);
  assert.ok(validateDocument(null).length > 0);
});

test("a bad diagram step is reported under flow.diagram", () => {
  const d = clone(file().document);
  d.flow.diagram.steps[0].message.style = "shout";
  assert.ok(
    text(validateDocument(d)).some((m) => m.startsWith("flow.diagram.steps[0].message.style")),
  );
});

test("a draft's paths gain document.", () => {
  const d = clone(file().document);
  d.flow.diagram.steps[0].message.style = "shout";
  const found = text(validateDocumentDraft({ subject: "s", document: d }));
  assert.ok(found.some((m) => m.startsWith("document.flow.diagram.steps[0].message.style")));
});

test("a draft needs a one-line subject", () => {
  const document = file().document;
  assert.ok(text(validateDocumentDraft({ document })).some((m) => m.includes("subject")));
  assert.ok(
    text(validateDocumentDraft({ subject: "a\nb", document })).some((m) => m.startsWith("subject")),
  );
  assert.ok(validateDocumentDraft({ subject: "s", document, extra: 1 }).length > 0);
});

test("a flow that is not an object gives no diagram problems and no crash", () => {
  const d = clone(file().document);
  d.flow = "x";
  const found = text(validateDocument(d));
  assert.ok(found.length > 0 && found.every((m) => !m.startsWith("flow.diagram")));
  d.flow = { text: "t", diagram: null };
  assert.ok(validateDocument(d).length > 0);
});

test("a file with a missing key is refused", () => {
  const f = file();
  delete f.sources;
  assert.ok(text(validateDocumentFile(f)).some((m) => m.includes("sources")));
});

const guide = (): Json =>
  JSON.parse(readFileSync("src/core/document/vectors/onboarding.json", "utf8"));

test("a guide's bad node is reported under architecture.diagram and no explanation problem appears", () => {
  const d = clone(guide().document);
  d.architecture.diagram.nodes[0].shape = "box";
  const found = text(validateDocument(d));
  assert.ok(found.length > 0 && found.every((m) => m.startsWith("architecture.diagram.nodes[0]")));
  const draft = text(validateDocumentDraft({ subject: "s", document: d }));
  assert.ok(draft.every((m) => m.startsWith("document.architecture.diagram.nodes[0]")));
});

test("a guide with an architecture that is not an object gives no crash", () => {
  const d = clone(guide().document);
  d.architecture = "x";
  const found = text(validateDocument(d));
  assert.ok(found.length > 0 && found.every((m) => !m.startsWith("architecture.diagram")));
});

test("a brainstorm gives its own problems and no diagram problems", () => {
  const d = clone(
    JSON.parse(readFileSync("src/core/document/vectors/brainstorm.json", "utf8")).document,
  );
  d.nextSteps = [];
  d.goal = 3;
  const found = text(validateDocument(d));
  assert.ok(found.length > 0 && found.every((m) => /^(nextSteps|goal)/.test(m)), found.join("; "));
  const draft = text(validateDocumentDraft({ subject: "s", document: d }));
  assert.ok(draft.every((m) => m.startsWith("document.")));
});
