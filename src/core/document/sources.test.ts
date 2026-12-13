import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkDocumentSources, documentSourceItems } from "./sources.ts";
import type { TarsDocument } from "./types.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;

/** A project with `src/a.ts` (3 lines), a folder, a `.tars` file and a link to a file outside. */
function project(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "tars-doc-")));
  const outside = realpathSync(mkdtempSync(join(tmpdir(), "tars-outside-")));
  mkdirSync(join(dir, "src/sub"), { recursive: true });
  mkdirSync(join(dir, ".tars"));
  writeFileSync(join(dir, "src/a.ts"), "one\ntwo\nthree\n");
  writeFileSync(join(dir, ".tars/config.yml"), "voice:\n");
  writeFileSync(join(outside, "secret.ts"), "x\n");
  symlinkSync(join(outside, "secret.ts"), join(dir, "src/link.ts"));
  return dir;
}

const src = (file: string, startLine?: number, endLine?: number) =>
  startLine === undefined ? { file } : { file, startLine, endLine };

/** A document whose every place is `src/a.ts`. */
function doc(): Json {
  return {
    kind: "explanation",
    title: "t",
    purpose: "p",
    entryPoints: [
      { name: "e0", text: "t", source: src("src/a.ts", 1, 3) },
      { name: "e1", text: "t", source: src("src/a.ts") },
    ],
    flow: {
      text: "f",
      diagram: {
        kind: "sequence",
        title: "d",
        participants: [
          { id: "a", label: "A" },
          { id: "b", label: "B", source: src("src/a.ts", 1, 2) },
        ],
        steps: [{ message: { from: "a", to: "b", text: "x", style: "call" } }],
      },
    },
    dependencies: [
      { name: "d0", text: "t", source: src("src/a.ts") },
      { name: "lib", text: "t" },
    ],
    gotchas: [{ name: "g0", text: "t", source: src("src/a.ts", 2, 3) }],
  };
}

const check = async (d: Json, dir: string) =>
  (await checkDocumentSources(d as TarsDocument, dir)).map((p) => `${p.path}: ${p.message}`);

test("a document whose places exist has no problems; a dependency without a source is not checked", async () => {
  assert.deepEqual(await check(doc(), project()), []);
});

test("the items are listed in document order with their paths", () => {
  assert.deepEqual(
    documentSourceItems(doc() as TarsDocument).map((i) => i.path),
    [
      "entryPoints[0]",
      "entryPoints[1]",
      "flow.diagram.participants[1]",
      "dependencies[0]",
      "gotchas[0]",
    ],
  );
});

test("a missing file in an entry point, a participant and a gotcha", async () => {
  const d = doc();
  d.entryPoints[1].source = src("src/gone.ts");
  d.flow.diagram.participants[1].source = src("src/gone.ts");
  d.gotchas[0].source = src("src/gone.ts");
  assert.deepEqual(await check(d, project()), [
    "entryPoints[1].source.file: src/gone.ts does not exist",
    "flow.diagram.participants[1].source.file: src/gone.ts does not exist",
    "gotchas[0].source.file: src/gone.ts does not exist",
  ]);
});

test("endLine past the end, in a dependency", async () => {
  const d = doc();
  d.dependencies[0].source = src("src/a.ts", 2, 9);
  assert.deepEqual(await check(d, project()), [
    "dependencies[0].source: endLine 9 is past the end of src/a.ts (3 lines)",
  ]);
});

test("a link out of the project, a file under .tars and a folder", async () => {
  const d = doc();
  d.entryPoints[0].source = src("src/link.ts");
  d.entryPoints[1].source = src(".tars/config.yml");
  d.gotchas[0].source = src("src/sub");
  assert.deepEqual(await check(d, project()), [
    "entryPoints[0].source.file: src/link.ts is outside the project",
    "entryPoints[1].source.file: .tars/config.yml is TARS output, not code",
    "gotchas[0].source.file: src/sub is not a file",
  ]);
});

test("a flow diagram with no source is a problem even when the items have sources", async () => {
  const d = doc();
  delete d.flow.diagram.participants[1].source;
  assert.deepEqual(await check(d, project()), [
    "flow.diagram: no item says where it is in the code; give at least one a source",
  ]);
});

test("problems come in document order, the flow's first problem before the files'", async () => {
  const d = doc();
  delete d.flow.diagram.participants[1].source;
  d.gotchas[0].source = src("src/gone.ts");
  d.entryPoints[0].source = src("src/gone.ts");
  assert.deepEqual(
    (await check(d, project())).map((l) => l.split(":")[0]),
    ["flow.diagram", "entryPoints[0].source.file", "gotchas[0].source.file"],
  );
});

/** A guide whose every place is `src/a.ts`. */
function guide(): Json {
  return {
    kind: "onboarding",
    title: "t",
    whatItDoes: "w",
    howToRun: {
      requirements: [{ name: "r0", text: "t", source: src("src/a.ts", 1, 1) }],
      commands: [
        { command: "c0", text: "t", source: src("src/a.ts") },
        { command: "c1", text: "t", source: src("src/a.ts") },
      ],
    },
    howToTest: { commands: [{ command: "t0", text: "t", source: src("src/a.ts") }] },
    architecture: {
      text: "a",
      diagram: {
        kind: "component",
        title: "d",
        nodes: [
          { id: "a", label: "A", shape: "component", source: src("src/a.ts", 1, 2) },
          { id: "b", label: "B", shape: "external" },
        ],
        edges: [],
      },
    },
    conventions: [{ name: "k0", text: "t", source: src("src/a.ts", 2, 3) }],
    whereToStart: [{ name: "w0", text: "t", source: src("src/a.ts") }],
  };
}

test("a guide whose places exist has no problems", async () => {
  assert.deepEqual(await check(guide(), project()), []);
});

test("a guide's items are listed in document order with their paths", () => {
  assert.deepEqual(
    documentSourceItems(guide() as TarsDocument).map((i) => i.path),
    [
      "howToRun.requirements[0]",
      "howToRun.commands[0]",
      "howToRun.commands[1]",
      "howToTest.commands[0]",
      "architecture.diagram.nodes[0]",
      "conventions[0]",
      "whereToStart[0]",
    ],
  );
});

test("a guide: a missing file in a command, a folder, endLine past the end", async () => {
  const g = guide();
  g.howToRun.commands[1].source = src("src/gone.ts");
  g.architecture.diagram.nodes[0].source = src("src/sub");
  g.whereToStart[0].source = src("src/a.ts", 2, 9);
  assert.deepEqual(await check(g, project()), [
    "howToRun.commands[1].source.file: src/gone.ts does not exist",
    "architecture.diagram.nodes[0].source.file: src/sub is not a file",
    "whereToStart[0].source: endLine 9 is past the end of src/a.ts (3 lines)",
  ]);
});

test("a guide's architecture with no sourced part is a problem first", async () => {
  const g = guide();
  delete g.architecture.diagram.nodes[0].source;
  g.conventions[0].source = src("src/gone.ts");
  assert.deepEqual(await check(g, project()), [
    "architecture.diagram: no item says where it is in the code; give at least one a source",
    "conventions[0].source.file: src/gone.ts does not exist",
  ]);
});

/** A brainstorm whose cited places are `src/a.ts`. */
function brainstorm(): Json {
  return {
    kind: "brainstorm",
    title: "t",
    goal: "g",
    decisions: [
      { name: "d0", text: "t", source: src("src/a.ts", 1, 2) },
      { name: "d1", text: "t" },
    ],
    rejected: [],
    openQuestions: [{ name: "q0", text: "t", source: src("src/a.ts") }],
    risks: [{ name: "r0", text: "t", source: src("src/a.ts", 2, 3) }],
    nextSteps: [{ name: "n0", text: "t" }],
  };
}

test("a brainstorm with no source at all passes; its items are listed in list order", async () => {
  const b = brainstorm();
  for (const l of ["decisions", "openQuestions", "risks"]) for (const i of b[l]) delete i.source;
  assert.deepEqual(await check(b, project()), []);
  assert.deepEqual(documentSourceItems(b as TarsDocument), []);
  assert.deepEqual(
    documentSourceItems(brainstorm() as TarsDocument).map((i) => i.path),
    ["decisions[0]", "openQuestions[0]", "risks[0]"],
  );
});

test("a brainstorm: a missing file, a folder and an endLine past the end", async () => {
  const b = brainstorm();
  b.decisions[0].source = src("src/gone.ts");
  b.openQuestions[0].source = src("src/sub");
  b.risks[0].source = src("src/a.ts", 2, 9);
  assert.deepEqual(await check(b, project()), [
    "decisions[0].source.file: src/gone.ts does not exist",
    "openQuestions[0].source.file: src/sub is not a file",
    "risks[0].source: endLine 9 is past the end of src/a.ts (3 lines)",
  ]);
});
