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
  for (const name of [
    "explanation",
    "explanation-empty",
    "explanation-long",
    "onboarding",
    "onboarding-empty",
    "onboarding-long",
    "brainstorm",
    "brainstorm-empty",
    "brainstorm-long",
  ]) {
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

test("a sequence diagram as the architecture is one problem and checkDiagram does not run", () => {
  const d = doc("onboarding");
  d.architecture.diagram = doc("explanation").flow.diagram;
  assert.deepEqual(found(d), [
    "architecture.diagram.kind: the architecture is a component diagram, not sequence",
  ]);
});

test("a diagram problem of the architecture is prefixed with architecture.diagram.", () => {
  const d = doc("onboarding");
  d.architecture.diagram.edges[0].to = "x";
  assert.deepEqual(found(d), ["architecture.diagram.edges[0].to: no node x"]);
});

test("startLine after endLine in every list of a guide", () => {
  const d = doc("onboarding");
  d.howToRun.requirements[0].source = { file: "a", startLine: 5, endLine: 4 };
  d.howToRun.commands[0].source = { file: "a", startLine: 5, endLine: 4 };
  d.howToTest.commands[0].source = { file: "a", startLine: 50, endLine: 42 };
  d.conventions[1].source = { file: "a", startLine: 9, endLine: 1 };
  d.whereToStart[0].source = { file: "a", startLine: 3, endLine: 2 };
  assert.deepEqual(found(d), [
    "howToRun.requirements[0].source: startLine 5 is after endLine 4",
    "howToRun.commands[0].source: startLine 5 is after endLine 4",
    "howToTest.commands[0].source: startLine 50 is after endLine 42",
    "conventions[1].source: startLine 9 is after endLine 1",
    "whereToStart[0].source: startLine 3 is after endLine 2",
  ]);
});

test("a command, a requirement, a convention or a place listed twice is a problem", () => {
  const d = doc("onboarding");
  d.howToRun.commands[1].command = d.howToRun.commands[0].command;
  d.howToRun.requirements[1].name = d.howToRun.requirements[0].name;
  d.conventions[1].name = d.conventions[0].name;
  d.whereToStart[1].name = d.whereToStart[0].name;
  assert.deepEqual(found(d), [
    `howToRun.requirements[1].name: ${d.howToRun.requirements[0].name} is listed twice`,
    `howToRun.commands[1].command: ${d.howToRun.commands[0].command} is listed twice`,
    `conventions[1].name: ${d.conventions[0].name} is listed twice`,
    `whereToStart[1].name: ${d.whereToStart[0].name} is listed twice`,
  ]);
});

test("the same command in run and test is not a problem", () => {
  const d = doc("onboarding");
  d.howToTest.commands[0].command = d.howToRun.commands[0].command;
  assert.deepEqual(found(d), []);
});

test("a guide's problems come in document order", () => {
  const d = doc("onboarding");
  d.whereToStart[1].name = d.whereToStart[0].name;
  d.architecture.diagram.edges[0].to = "x";
  d.howToRun.commands[1].command = d.howToRun.commands[0].command;
  assert.deepEqual(
    checkDocument(d as never).map((p) => p.path.split(/[.[]/)[0]),
    ["howToRun", "architecture", "whereToStart"],
  );
});

test("a brainstorm: startLine after endLine in each list, a name twice in one list", () => {
  const d = doc("brainstorm");
  d.decisions[1].source = { file: "a", startLine: 50, endLine: 42 };
  d.rejected[0].source = { file: "a", startLine: 3, endLine: 2 };
  d.openQuestions[1].source = { file: "a", startLine: 9, endLine: 1 };
  d.risks[0].source = { file: "a", startLine: 4, endLine: 3 };
  d.nextSteps[2].name = d.nextSteps[0].name;
  assert.deepEqual(found(d), [
    "decisions[1].source: startLine 50 is after endLine 42",
    "rejected[0].source: startLine 3 is after endLine 2",
    "openQuestions[1].source: startLine 9 is after endLine 1",
    "risks[0].source: startLine 4 is after endLine 3",
    `nextSteps[2].name: ${d.nextSteps[0].name} is listed twice`,
  ]);
});

test("a brainstorm: the same name in two lists is not a problem", () => {
  const d = doc("brainstorm");
  d.risks[0].name = d.decisions[0].name;
  assert.deepEqual(found(d), []);
});
