import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import {
  BLOCK_TYPES,
  C4_LEVELS,
  C4_STORES,
  C4_TYPES,
  CARDINALITIES,
  DIAGRAM_KINDS,
  DIAGRAM_SCHEMA_VERSION,
  DIRECTIONS,
  EDGE_STYLES,
  ER_KEYS,
  MESSAGE_STYLES,
  NODE_SHAPES,
} from "./types.ts";
import { validateDiagram } from "./validate.ts";

// Test documents are edited freely by path, so they are not typed.
// biome-ignore lint/suspicious/noExplicitAny: see above
type Json = Record<string, any>;

const schema = JSON.parse(readFileSync("schemas/diagram.v1.json", "utf8")) as Json;
const VECTORS = ["sequence", "sequence-minimal", "component", "c4-context", "c4-container", "er"];
const vector = (name: string): Json =>
  JSON.parse(readFileSync(`src/core/diagram/vectors/${name}.json`, "utf8"));
const messages = (doc: unknown) => validateDiagram(doc).map((p) => `${p.path}: ${p.message}`);

for (const name of VECTORS) {
  test(`vector ${name} validates`, () => {
    assert.deepEqual(messages(vector(name)), []);
  });
}

test("the schema compiles under strict Ajv", () => {
  const ajv = new Ajv2020({ strict: true });
  ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
  ajv.compile(schema);
});

test("the version in the schema and the types agree", () => {
  assert.equal(schema["x-schemaVersion"], DIAGRAM_SCHEMA_VERSION);
});

test("the enums match the types", () => {
  const d = schema.$defs;
  const step = d.step.properties;
  assert.deepEqual(d.sequence.properties.kind.const, "sequence");
  assert.deepEqual(
    schema.oneOf.map((r: Json) => r.$ref.split("/").pop()),
    [...DIAGRAM_KINDS],
  );
  assert.deepEqual(step.message.properties.style.enum, [...MESSAGE_STYLES]);
  assert.deepEqual(step.block.properties.type.enum, [...BLOCK_TYPES]);
  assert.deepEqual(d.component.properties.nodes.items.properties.shape.enum, [...NODE_SHAPES]);
  assert.deepEqual(d.component.properties.edges.items.properties.style.enum, [...EDGE_STYLES]);
  assert.deepEqual(d.component.properties.direction.enum, [...DIRECTIONS]);
  assert.deepEqual(d.c4.properties.level.enum, [...C4_LEVELS]);
  assert.deepEqual(d.c4.properties.elements.items.properties.type.enum, [...C4_TYPES]);
  assert.deepEqual(d.c4.properties.elements.items.properties.store.enum, [...C4_STORES]);
  assert.deepEqual(
    d.er.properties.entities.items.properties.attributes.items.properties.keys.items.enum,
    [...ER_KEYS],
  );
  assert.deepEqual(d.cardinality.enum, [...CARDINALITIES]);
});

test("every property of the schema has a description", () => {
  const missing: string[] = [];
  const walk = (node: unknown, at: string): void => {
    if (Array.isArray(node)) {
      for (const [i, x] of node.entries()) walk(x, `${at}[${i}]`);
      return;
    }
    if (typeof node !== "object" || node === null) return;
    for (const [k, v] of Object.entries(node as Json)) {
      if (k === "properties") {
        for (const [name, p] of Object.entries(v as Json)) {
          if (!(p as Json).description) missing.push(`${at}.${name}`);
          walk(p, `${at}.${name}`);
        }
      } else if (k === "$defs") {
        for (const [name, p] of Object.entries(v as Json)) {
          if (!(p as Json).description) missing.push(`$defs.${name}`);
          walk(p, `$defs.${name}`);
        }
      } else walk(v, `${at}.${k}`);
    }
  };
  walk(schema, "");
  assert.deepEqual(missing, []);
});

function rejects(label: string, from: string, change: (d: Json) => void) {
  test(`rejected: ${label}`, () => {
    const d = vector(from);
    change(d);
    assert.notDeepEqual(messages(d), [], label);
  });
}

rejects("an unknown key at the top", "sequence", (d) => {
  d.extra = 1;
});
rejects("an unknown key in a participant", "sequence", (d) => {
  d.participants[0].extra = 1;
});
rejects("an unknown key in a message", "sequence", (d) => {
  d.steps[0].message.extra = 1;
});
rejects("a step with two keys", "sequence", (d) => {
  d.steps[0].note = d.steps[2].note;
});
rejects("an empty step", "sequence", (d) => {
  d.steps[0] = {};
});
rejects("an unknown key in a component node", "component", (d) => {
  d.nodes[0].extra = 1;
});
rejects("an unknown key in a c4 element", "c4-container", (d) => {
  d.elements[0].extra = 1;
});
rejects("an unknown key in an entity", "er", (d) => {
  d.entities[0].extra = 1;
});
rejects("a label with a line break", "sequence", (d) => {
  d.steps[0].message.text = "a\nb";
});
rejects("a title with a line break", "er", (d) => {
  d.title = "a\nb";
});
rejects("a double quote in a c4 label", "c4-context", (d) => {
  d.elements[0].label = 'The "buyer"';
});
rejects("a double quote in an er comment", "er", (d) => {
  d.entities[0].attributes[1].comment = 'the "name"';
});
rejects("a double quote in an er relationship label", "er", (d) => {
  d.relationships[0].label = 'says "hi"';
});
rejects("an id starting with a digit", "sequence", (d) => {
  d.participants[0].id = "1shopper";
});
test("an attribute type is taken as the code writes it (4.7)", () => {
  const withType = (type: string) => {
    const d = vector("er");
    d.entities[0].attributes[0].type = type;
    return messages(d);
  };
  for (const type of [
    "DECIMAL(12, 2)",
    "timestamp with time zone",
    "List<String>",
    "Map<String, List<Int>>",
    "java.math.BigDecimal",
    "string?",
    "int[]",
    `T${"x".repeat(59)}`,
  ]) {
    assert.deepEqual(withType(type), [], type);
  }
  for (const type of [
    "1x",
    " int",
    "a:b",
    "a#b",
    'a"b',
    "a?b",
    "a??",
    `T${"x".repeat(60)}`,
    `T${"x".repeat(59)}?`,
  ]) {
    assert.notDeepEqual(withType(type), [], type);
  }
});
rejects("an attribute name starting with a digit", "er", (d) => {
  d.entities[0].attributes[0].name = "1id";
});
rejects("startLine without endLine", "sequence", (d) => {
  delete d.participants[2].source.endLine;
});
rejects("a source path with ..", "sequence", (d) => {
  d.participants[2].source.file = "../x";
});
rejects("one participant", "sequence", (d) => {
  d.participants = d.participants.slice(0, 1);
});
rejects("no steps", "sequence", (d) => {
  d.steps = [];
});
rejects("a block with no steps", "sequence", (d) => {
  d.steps[3].block.steps = [];
});
rejects("a repeated key", "er", (d) => {
  d.entities[2].attributes[0].keys = ["PK", "PK"];
});
rejects("four keys", "er", (d) => {
  d.entities[2].attributes[0].keys = ["PK", "FK", "UK", "PK"];
});
rejects("a cardinality that is not listed", "er", (d) => {
  d.relationships[0].toCardinality = "many";
});
rejects("a c4 level that is not listed", "c4-context", (d) => {
  d.level = "dynamic";
});
rejects("no nodes", "component", (d) => {
  d.nodes = [];
});
rejects("a missing key", "component", (d) => {
  delete d.edges;
});
rejects("a direction that is not listed", "component", (d) => {
  d.direction = "RL";
});

test("a mistake in a sequence gives that kind's path, not oneOf noise", () => {
  const d = vector("sequence");
  d.steps[1].message.style = "shout";
  const out = messages(d);
  assert.equal(out.length, 1, out.join("\n"));
  assert.match(out[0] ?? "", /^steps\[1\]\.message\.style: must be one of call, reply, async/);
});

test("an unknown kind is refused with the whole schema", () => {
  assert.notDeepEqual(messages({ kind: "gantt", title: "x" }), []);
  assert.notDeepEqual(messages(null), []);
});

test("schemaVersion is not a key of a diagram", () => {
  const d = vector("er");
  d.schemaVersion = "1.0";
  assert.notDeepEqual(messages(d), []);
});
