import assert from "node:assert/strict";
import { test } from "node:test";
import { put, tempDir } from "../target/test-repo.ts";
import { component, er, sequence } from "./diagram-data.ts";
import { checkMrSources } from "./sources.ts";
import { draft, target } from "./test-data.ts";
import type { MrDiagrams } from "./types.ts";

/**
 * A project with `src/app.ts` (3 lines), an unchanged `src/caller.ts` (2 lines) and a two-line
 * migration `db/migrations/002_orders.sql`.
 */
function project(): string {
  const dir = tempDir("tars-mrsrc-");
  put(dir, "db/migrations/002_orders.sql", "create table orders;\nalter table orders;\n");
  put(dir, "src/app.ts", "a\nb\nc\n");
  put(dir, "src/caller.ts", "x\ny\n");
  return dir;
}

const run = async (diagrams: MrDiagrams | undefined, root = project()) =>
  (await checkMrSources(draft({ diagrams }), target(), root)).map((p) => `${p.path}: ${p.message}`);

test("no diagrams: nothing to check", async () => {
  assert.deepEqual(await run(undefined), []);
});

test("the approach: at least one source, each file in the project with its lines", async () => {
  assert.deepEqual(await run({ approach: sequence() }), []);
  const bare = sequence({ participants: sequence().participants.map(({ source: _s, ...p }) => p) });
  assert.deepEqual(await run({ approach: bare }), [
    "diagrams.approach: no item says where it is in the code; give at least one a source",
  ]);
  const missing = sequence({
    participants: [
      { id: "ui", label: "Form" },
      { id: "app", label: "App", source: { file: "src/nope.ts" } },
      { id: "db", label: "Store" },
    ],
  });
  const [gone] = await run({ approach: missing });
  assert.match(gone ?? "", /^diagrams\.approach\.participants\[1\]\.source\.file: /);
  const long = sequence({
    participants: [
      { id: "ui", label: "Form" },
      { id: "app", label: "App", source: { file: "src/app.ts", startLine: 1, endLine: 9 } },
      { id: "db", label: "Store" },
    ],
  });
  assert.deepEqual(await run({ approach: long }), [
    "diagrams.approach.participants[1].source: endLine 9 is past the end of src/app.ts (3 lines)",
  ]);
});

test("the before: changed files are taken as they are, other files are read", async () => {
  const node = (id: string, file: string, endLine?: number) => ({
    id,
    label: id,
    shape: "component" as const,
    source: endLine === undefined ? { file } : { file, startLine: 1, endLine },
  });
  const before = (...nodes: ReturnType<typeof node>[]) =>
    component({ nodes: [...nodes, { id: "z", label: "Z", shape: "store" }], edges: [] });
  const approach = component({
    nodes: [{ id: "a", label: "A", shape: "component", source: { file: "src/app.ts" } }],
    edges: [],
  });
  // a deleted changed file, a modified changed file past its current end: not read
  assert.deepEqual(
    await run({ approach, before: before(node("g", "src/gone.ts"), node("m", "src/app.ts", 50)) }),
    [],
  );
  // a renamed file, cited by its old path: not read
  assert.deepEqual(await run({ approach, before: before(node("r", "src/prev.ts", 40)) }), []);
  // an unchanged file that exists, lines in range
  assert.deepEqual(await run({ approach, before: before(node("c", "src/caller.ts", 2)) }), []);
  // an unchanged file, past its end
  assert.deepEqual(await run({ approach, before: before(node("c", "src/caller.ts", 5)) }), [
    "diagrams.before.nodes[0].source: endLine 5 is past the end of src/caller.ts (2 lines)",
  ]);
  // neither changed nor on disk
  const [none] = await run({ approach, before: before(node("n", "src/never.ts")) });
  assert.match(none ?? "", /^diagrams\.before\.nodes\[0\]\.source\.file: /);
  // no source at all
  assert.deepEqual(await run({ approach, before: component() }), []);
});

test("the deployment: at least one source, each file read in the project", async () => {
  assert.deepEqual(await run({ deployment: er() }), []);
  const bare = er({ entities: er().entities.map(({ source: _s, ...e }) => e) });
  assert.deepEqual(await run({ approach: component(), deployment: bare }), [
    "diagrams.approach: no item says where it is in the code; give at least one a source",
    "diagrams.deployment: no item says where it is in the code; give at least one a source",
  ]);
  const cite = (source: { file: string; startLine?: number; endLine?: number }) =>
    er({ entities: [{ ...er().entities[0]!, source }, er().entities[1]!] });
  const [gone] = await run({ deployment: cite({ file: "db/migrations/nope.sql" }) });
  assert.match(gone ?? "", /^diagrams\.deployment\.entities\[0\]\.source\.file: /);
  assert.deepEqual(
    await run({
      deployment: cite({ file: "db/migrations/002_orders.sql", startLine: 1, endLine: 4 }),
    }),
    [
      "diagrams.deployment.entities[0].source: endLine 4 is past the end of db/migrations/002_orders.sql (2 lines)",
    ],
  );
  // a deleted changed file is not taken as it is, unlike in the before
  const [deleted] = await run({ deployment: cite({ file: "src/gone.ts" }) });
  assert.match(deleted ?? "", /^diagrams\.deployment\.entities\[0\]\.source\.file: /);
});
