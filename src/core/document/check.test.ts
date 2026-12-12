import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkDocument } from "./check.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;
const doc = (name = "explanation"): Json =>
  JSON.parse(readFileSync(`src/core/document/vectors/${name}.json`, "utf8")).document;
const found = (d: Json) => checkDocument(d as never).map((p) => `${p.path}: ${p.message}`);

test("the vectors give no problems", () => {
  for (const name of ["explanation", "explanation-empty", "explanation-long"]) {
    assert.deepEqual(found(doc(name)), [], name);
  }
});

test("a component diagram as the flow is one problem and checkDiagram does not run", () => {
  const d = doc();
  d.flow.diagram = {
    kind: "component",
    title: "t",
    nodes: [
      { id: "a", label: "A", shape: "component" },
      { id: "a", label: "B", shape: "component" },
    ],
    edges: [],
  };
  assert.deepEqual(found(d), ["flow.diagram.kind: the flow is a sequence diagram, not component"]);
});

test("a diagram problem is prefixed with flow.diagram.", () => {
  const d = doc();
  d.flow.diagram.steps[0].message.to = "x";
  assert.deepEqual(found(d), ["flow.diagram.steps[0].message.to: no participant x"]);
});

test("startLine after endLine in an entry point, a dependency and a gotcha", () => {
  const d = doc();
  d.entryPoints[1].source = { file: "a.ts", startLine: 50, endLine: 42 };
  d.dependencies[0].source = { file: "a.ts", startLine: 3, endLine: 2 };
  d.gotchas[2].source = { file: "a.ts", startLine: 9, endLine: 1 };
  assert.deepEqual(found(d), [
    "entryPoints[1].source: startLine 50 is after endLine 42",
    "dependencies[0].source: startLine 3 is after endLine 2",
    "gotchas[2].source: startLine 9 is after endLine 1",
  ]);
});

test("a name twice in a section is a problem; the same name in two sections is not", () => {
  const d = doc();
  d.gotchas[3 - 1].name = d.gotchas[0].name;
  assert.deepEqual(found(d), [`gotchas[2].name: ${d.gotchas[0].name} is listed twice`]);
  const e = doc();
  e.gotchas[0].name = e.entryPoints[0].name;
  assert.deepEqual(found(e), []);
});

test("problems come in document order", () => {
  const d = doc();
  d.gotchas[1].name = d.gotchas[0].name;
  d.flow.diagram.steps[0].message.to = "x";
  d.entryPoints[1].name = d.entryPoints[0].name;
  assert.deepEqual(
    checkDocument(d as never).map((p) => p.path.split(/[.[]/)[0]),
    ["entryPoints", "flow", "gotchas"],
  );
});
