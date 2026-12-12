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
