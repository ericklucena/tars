import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkDiagramSources, checkSourceRefs, sourceFiles, sourcesOf } from "./sources.ts";
import type { Diagram } from "./types.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;

/** A project with `src/a.ts` (3 lines), an empty file, a folder, a `.tars` file and a file outside. */
function project(): { dir: string; outside: string } {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "tars-diagram-")));
  const outside = realpathSync(mkdtempSync(join(tmpdir(), "tars-outside-")));
  mkdirSync(join(dir, "src/sub"), { recursive: true });
  mkdirSync(join(dir, ".tars"));
  writeFileSync(join(dir, "src/a.ts"), "one\ntwo\nthree\n");
  writeFileSync(join(dir, "src/empty.ts"), "");
  writeFileSync(join(dir, ".tars/config.yml"), "voice:\n");
  writeFileSync(join(outside, "secret.ts"), "x\n");
  symlinkSync(join(outside, "secret.ts"), join(dir, "src/link.ts"));
  return { dir, outside };
}

const diagram = (...sources: unknown[]): Diagram =>
  ({
    kind: "sequence",
    title: "t",
    participants: [
      ...sources.map((source, i) => ({ id: `p${i}`, label: `P${i}`, source })),
      { id: "last", label: "Last" },
    ],
    steps: [],
  }) as unknown as Diagram;

const check = async (d: Diagram, dir: string) =>
  (await checkDiagramSources(d, dir)).map((p) => `${p.path}: ${p.message}`);

test("a valid diagram has no problems", async () => {
  const { dir } = project();
  const d = diagram({ file: "src/a.ts", startLine: 1, endLine: 3 }, { file: "src/a.ts" });
  assert.deepEqual(await check(d, dir), []);
});

test("no item with a source", async () => {
  const { dir } = project();
  assert.deepEqual(await check(diagram(), dir), [
    ": no item says where it is in the code; give at least one a source",
  ]);
});

test("a missing file, a folder, TARS output", async () => {
  const { dir } = project();
  const d = diagram({ file: "src/gone.ts" }, { file: "src/sub" }, { file: ".tars/config.yml" });
  assert.deepEqual(await check(d, dir), [
    "participants[0].source.file: src/gone.ts does not exist",
    "participants[1].source.file: src/sub is not a file",
    "participants[2].source.file: .tars/config.yml is TARS output, not code",
  ]);
});

test("a link to a file outside the project is refused", async () => {
  const { dir } = project();
  assert.deepEqual(await check(diagram({ file: "src/link.ts" }), dir), [
    "participants[0].source.file: src/link.ts is outside the project",
  ]);
});

test("a link to a folder inside the project that reaches .tars is TARS output", async () => {
  const { dir } = project();
  symlinkSync(join(dir, ".tars"), join(dir, "src/meta"));
  assert.deepEqual(await check(diagram({ file: "src/meta/config.yml" }), dir), [
    "participants[0].source.file: src/meta/config.yml is TARS output, not code",
  ]);
});

test("endLine past the end gives the line count; the last line is fine", async () => {
  const { dir } = project();
  assert.deepEqual(await check(diagram({ file: "src/a.ts", startLine: 1, endLine: 3 }), dir), []);
  assert.deepEqual(await check(diagram({ file: "src/a.ts", startLine: 2, endLine: 4 }), dir), [
    "participants[0].source: endLine 4 is past the end of src/a.ts (3 lines)",
  ]);
});

test("an empty file is fine as a whole, and has no line to point at", async () => {
  const { dir } = project();
  assert.deepEqual(await check(diagram({ file: "src/empty.ts" }), dir), []);
  assert.deepEqual(await check(diagram({ file: "src/empty.ts", startLine: 1, endLine: 1 }), dir), [
    "participants[0].source: endLine 1 is past the end of src/empty.ts (0 lines)",
  ]);
});

test("startLine after endLine is left to checkDiagram", async () => {
  const { dir } = project();
  assert.deepEqual(await check(diagram({ file: "src/a.ts", startLine: 3, endLine: 1 }), dir), []);
});

test("a file cited twice is one problem per item and is read once", async () => {
  const { dir } = project();
  const d = diagram({ file: "src/gone.ts" }, { file: "src/gone.ts" });
  assert.deepEqual(await check(d, dir), [
    "participants[0].source.file: src/gone.ts does not exist",
    "participants[1].source.file: src/gone.ts does not exist",
  ]);
});

test("problems come in diagram order", async () => {
  const { dir } = project();
  const d = diagram({ file: "src/a.ts", startLine: 1, endLine: 9 }, { file: "src/gone.ts" });
  assert.deepEqual(
    (await check(d, dir)).map((l) => l.split(":")[0]),
    ["participants[0].source", "participants[1].source.file"],
  );
});

test("sourcesOf lists items in diagram order for every kind", () => {
  const src = (file: string) => ({ file });
  const component = {
    kind: "component",
    title: "t",
    groups: [{ id: "g", label: "G", source: src("g.ts") }],
    nodes: [
      { id: "a", label: "A", shape: "component" },
      { id: "b", label: "B", shape: "store", source: src("b.ts") },
    ],
    edges: [],
  } as Json;
  assert.deepEqual(
    sourcesOf(component as Diagram).map((s) => `${s.path} ${s.label} ${s.source.file}`),
    ["groups[0] G g.ts", "nodes[1] B b.ts"],
  );
  const c4 = {
    kind: "c4",
    title: "t",
    level: "container",
    boundaries: [{ id: "x", label: "X", source: src("x.md") }],
    elements: [{ id: "e", type: "system", label: "E", source: src("e.ts") }],
    relations: [],
  } as Json;
  assert.deepEqual(
    sourcesOf(c4 as Diagram).map((s) => s.path),
    ["boundaries[0]", "elements[0]"],
  );
  const er = {
    kind: "er",
    title: "t",
    entities: [{ id: "t", label: "T", attributes: [], source: src("t.sql") }],
    relationships: [],
  } as Json;
  assert.deepEqual(
    sourcesOf(er as Diagram).map((s) => s.path),
    ["entities[0]"],
  );
});

test("sourceFiles: each file once, sorted", () => {
  const d = diagram({ file: "b.ts" }, { file: "a.ts" }, { file: "b.ts", startLine: 1, endLine: 2 });
  assert.deepEqual(sourceFiles(d), ["a.ts", "b.ts"]);
});

test("checkSourceRefs: no items, no problems; the paths are the caller's", async () => {
  const { dir } = project();
  assert.deepEqual(await checkSourceRefs([], dir), []);
  const found = await checkSourceRefs(
    [{ path: "gotchas[2]", source: { file: "src/gone.ts" } }],
    dir,
  );
  assert.deepEqual(
    found.map((p) => `${p.path}: ${p.message}`),
    ["gotchas[2].source.file: src/gone.ts does not exist"],
  );
});
