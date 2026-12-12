import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkDiagram } from "./check.ts";
import type { Diagram } from "./types.ts";

// biome-ignore lint/suspicious/noExplicitAny: test documents are edited by path
type Json = Record<string, any>;

const vector = (name: string): Json =>
  JSON.parse(readFileSync(`src/core/diagram/vectors/${name}.json`, "utf8"));
const lines = (d: Json) => checkDiagram(d as Diagram).map((p) => `${p.path}: ${p.message}`);

for (const name of [
  "sequence",
  "sequence-minimal",
  "component",
  "c4-context",
  "c4-container",
  "er",
]) {
  test(`vector ${name} has no problems`, () => {
    assert.deepEqual(lines(vector(name)), []);
  });
}

function problem(label: string, from: string, change: (d: Json) => void, expected: string[]) {
  test(label, () => {
    const d = vector(from);
    change(d);
    assert.deepEqual(lines(d), expected);
  });
}

problem(
  "a participant id used twice",
  "sequence",
  (d) => {
    d.participants.push({ id: "shopper", label: "Again" });
  },
  ["participants[4].id: id shopper is used twice"],
);
problem(
  "a message from a participant that does not exist",
  "sequence",
  (d) => {
    d.steps[0].message.from = "ghost";
  },
  ["steps[0].message.from: no participant ghost"],
);
problem(
  "a reference in a nested branch has its full path",
  "sequence",
  (d) => {
    d.steps[3].block.branches[0].steps[0].block.steps[0].message.to = "ghost";
  },
  ["steps[3].block.branches[0].steps[0].block.steps[0].message.to: no participant ghost"],
);
problem(
  "a note over a participant that does not exist",
  "sequence",
  (d) => {
    d.steps[2].note.over = ["browser", "ghost"];
  },
  ["steps[2].note.over[1]: no participant ghost"],
);
problem(
  "a note over the same participant twice",
  "sequence",
  (d) => {
    d.steps[2].note.over = ["cart", "cart"];
  },
  ["steps[2].note.over: note over the same participant twice"],
);
problem(
  "a self-message is allowed",
  "sequence-minimal",
  (d) => {
    d.steps[0].message.to = "a";
  },
  [],
);
problem(
  "branches on a loop",
  "sequence",
  (d) => {
    d.steps[3].block.type = "loop";
  },
  ["steps[3].block.branches: a loop block has no branches"],
);
problem(
  "blocks nested four deep",
  "sequence-minimal",
  (d) => {
    const msg = d.steps[0];
    let inner = { block: { type: "loop", label: "d4", steps: [msg] } };
    for (const l of ["d3", "d2", "d1"])
      inner = { block: { type: "loop", label: l, steps: [inner] } };
    d.steps = [inner];
  },
  ["steps[0].block.steps[0].block.steps[0].block.steps[0].block: blocks nested more than 3 deep"],
);
problem(
  "blocks nested three deep are allowed",
  "sequence-minimal",
  (d) => {
    const msg = d.steps[0];
    let inner = { block: { type: "loop", label: "d3", steps: [msg] } };
    for (const l of ["d2", "d1"]) inner = { block: { type: "loop", label: l, steps: [inner] } };
    d.steps = [inner];
  },
  [],
);
problem(
  "more than 150 steps counts the nested ones",
  "sequence-minimal",
  (d) => {
    const msg = d.steps[0];
    const block = {
      block: { type: "loop", label: "x", steps: Array.from({ length: 50 }, () => msg) },
    };
    d.steps = [block, block, { block: { type: "opt", label: "y", steps: [msg] } }, block];
  },
  ["steps: 155 steps; at most 150"],
);
problem(
  "exactly 150 steps is allowed",
  "sequence-minimal",
  (d) => {
    const msg = d.steps[0];
    const block = {
      block: { type: "loop", label: "x", steps: Array.from({ length: 49 }, () => msg) },
    };
    d.steps = [block, block, block];
  },
  [],
);
problem(
  "startLine after endLine",
  "sequence",
  (d) => {
    d.participants[2].source = { file: "a.ts", startLine: 50, endLine: 42 };
  },
  ["participants[2].source: startLine 50 is after endLine 42"],
);

problem(
  "a node in a group that does not exist",
  "component",
  (d) => {
    d.nodes[0].group = "ghost";
  },
  ["nodes[0].group: no group ghost"],
);
problem(
  "an edge to a node that does not exist",
  "component",
  (d) => {
    d.edges[1].to = "ghost";
  },
  ["edges[1].to: no node ghost"],
);
problem(
  "a group with nothing in it",
  "component",
  (d) => {
    d.groups.push({ id: "spare", label: "Spare" });
  },
  ["groups[2]: group spare is empty"],
);
problem(
  "a node id equal to a group id",
  "component",
  (d) => {
    d.nodes[0].id = "web";
    d.edges[0].from = "web";
  },
  ["nodes[0].id: id web is used twice", "edges[3].to: no node ui"],
);

problem("a person in a context diagram is allowed", "c4-context", () => {}, []);
problem(
  "a container in a context diagram",
  "c4-context",
  (d) => {
    d.elements[1].type = "container";
  },
  ["elements[1].type: a container does not belong in a context diagram"],
);
problem(
  "a component in a container diagram",
  "c4-container",
  (d) => {
    d.elements[1].type = "component";
  },
  ["elements[1].type: a component does not belong in a container diagram"],
);
problem(
  "a container in a component diagram is allowed",
  "c4-container",
  (d) => {
    d.level = "component";
  },
  [],
);
problem(
  "a person that is a database",
  "c4-context",
  (d) => {
    d.elements[0].store = "db";
  },
  ["elements[0].store: person has no db form"],
);
problem(
  "technology on a system",
  "c4-context",
  (d) => {
    d.elements[1].technology = "HTTP";
  },
  ["elements[1].technology: a system has no technology"],
);
problem(
  "an element in a boundary that does not exist",
  "c4-container",
  (d) => {
    d.elements[1].boundary = "ghost";
  },
  ["elements[1].boundary: no boundary ghost"],
);
problem(
  "a boundary with nothing in it",
  "c4-container",
  (d) => {
    d.boundaries.push({ id: "spare", label: "Spare" });
  },
  ["boundaries[1]: boundary spare is empty"],
);
problem(
  "a relation to an element that does not exist",
  "c4-container",
  (d) => {
    d.relations[2].to = "ghost";
  },
  ["relations[2].to: no element ghost"],
);
problem(
  "an element id used twice",
  "c4-container",
  (d) => {
    d.elements[2].id = "web";
    d.relations[1].to = "web";
  },
  [
    "elements[2].id: id web is used twice",
    "relations[2].from: no element api",
    "relations[3].from: no element api",
  ],
);

problem(
  "a relationship to an entity that does not exist",
  "er",
  (d) => {
    d.relationships[1].from = "ghost";
  },
  ["relationships[1].from: no entity ghost"],
);
problem(
  "an entity id used twice",
  "er",
  (d) => {
    d.entities[1].id = "customer";
  },
  [
    "entities[1].id: id customer is used twice",
    "relationships[0].to: no entity order",
    "relationships[1].from: no entity order",
    "relationships[3].to: no entity order",
  ],
);

test("problems come in document order", () => {
  const d = vector("sequence");
  d.participants[2].source = { file: "a.ts", startLine: 9, endLine: 1 };
  d.steps[5].message.to = "ghost";
  d.steps[0].message.from = "ghost";
  assert.deepEqual(lines(d), [
    "participants[2].source: startLine 9 is after endLine 1",
    "steps[0].message.from: no participant ghost",
    "steps[5].message.to: no participant ghost",
  ]);
});
