import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import { DEFAULT_CONFIG } from "./types.ts";
import { validateConfig } from "./validate.ts";

const dir = "schemas";

test("every schema in schemas/ compiles under strict Ajv", () => {
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  assert.ok(files.length > 0);
  for (const f of files) {
    const ajv = new Ajv2020({ strict: true });
    ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
    ajv.compile(JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));
  }
});

type Node = { default?: unknown; properties?: Record<string, Node>; [k: string]: unknown };
const schema = JSON.parse(readFileSync(`${dir}/config.v1.json`, "utf8")) as Node;

function leaves(node: Node, path: string, out: Map<string, unknown>) {
  if (node.properties) {
    for (const [k, v] of Object.entries(node.properties)) leaves(v, path ? `${path}.${k}` : k, out);
  } else {
    out.set(path, node.default);
  }
}

function flat(value: unknown, path: string, out: Map<string, unknown>) {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) flat(v, path ? `${path}.${k}` : k, out);
  } else {
    out.set(path, value);
  }
}

test("the default config validates", () => {
  assert.deepEqual(
    validateConfig(DEFAULT_CONFIG, () => 1),
    [],
  );
});

test("schema defaults equal DEFAULT_CONFIG, and the keys match", () => {
  const fromSchema = new Map<string, unknown>();
  leaves(schema, "", fromSchema);
  const fromCode = new Map<string, unknown>();
  flat(DEFAULT_CONFIG, "", fromCode);
  // the optional keys have no default
  for (const optional of ["vcs.url", "tracker.baseUrl", "tracker.acceptanceField"]) {
    assert.equal(fromSchema.get(optional), undefined);
    fromSchema.delete(optional);
  }
  assert.deepEqual([...fromSchema.keys()].sort(), [...fromCode.keys()].sort());
  for (const [k, v] of fromCode) assert.deepEqual(fromSchema.get(k), v, k);
});

test("the schema carries its version", () => {
  assert.equal(schema["x-schemaVersion"], "1.2");
});
