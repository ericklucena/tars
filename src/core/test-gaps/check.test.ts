import assert from "node:assert/strict";
import { test } from "node:test";
import type { CodeSource } from "../review/source.ts";
import type { NotReviewed } from "../review/types.ts";
import type { ChangedFile, Target } from "../target/resolve.ts";
import { checkTestGapsDraft } from "./check.ts";
import type { DraftGap, TestGapsDraft } from "./draft.ts";

const file = (path: string, over: Partial<ChangedFile> = {}): ChangedFile => ({
  path,
  status: "modified",
  additions: 1,
  deletions: 1,
  binary: false,
  ...over,
});

const target: Target = {
  root: "/p",
  kind: "branch",
  label: "x",
  branch: "x",
  refs: {
    base: "main",
    head: "x",
    baseSha: "1".repeat(40),
    startSha: null,
    headSha: "2".repeat(40),
  },
  commits: [],
  files: [
    file("src/a.ts"),
    file("src/gone.ts", { status: "deleted" }),
    file("img/logo.png", { binary: true }),
    file("src/skip.ts"),
    file("src/b.ts"),
  ],
  stats: { files: 5, additions: 5, deletions: 5 },
  warnings: [],
};

const FILES: Record<string, string> = {
  "src/a.ts": "line one\nconst a = 1;\nreturn a;\n",
  "src/untouched.ts": "export function f() {\n  return 1;\n}\n",
  "src/a.test.ts": "test('a', () => {});\n",
  "src/skip.ts": "skip\n",
  "img/logo.png": "png",
  "src/b.ts": "b\n",
};

/** A source that holds `FILES` on the new side and nothing else. */
const source: CodeSource = {
  hunks: async () => [],
  text: async (path, side) => (side === "new" ? (FILES[path] ?? null) : null),
};

const gap = (over: Partial<DraftGap> = {}): DraftGap => ({
  risk: "high",
  title: "t",
  detail: "d",
  location: { file: "src/a.ts", startLine: 2, endLine: 3 },
  evidence: "const a = 1;",
  existing: [],
  tests: [{ name: "n", kind: "unit", file: "src/new.test.ts", checks: "c" }],
  ...over,
});

const run = async (
  gaps: DraftGap[],
  notReviewed?: NotReviewed[],
  scope: NotReviewed[] = [],
): Promise<string[]> => {
  const draft: TestGapsDraft = { headline: "h", gaps, ...(notReviewed ? { notReviewed } : {}) };
  return (await checkTestGapsDraft(draft, target, scope, source)).map(
    (p) => `${p.path}: ${p.message}`,
  );
};

test("a valid draft, and one with no gaps, have no problems", async () => {
  assert.deepEqual(await run([gap()]), []);
  assert.deepEqual(await run([]), []);
});

test("a gap in a file the target does not change is accepted", async () => {
  const g = gap({
    location: { file: "src/untouched.ts", startLine: 1, endLine: 3 },
    evidence: "return 1;",
  });
  assert.deepEqual(await run([g]), []);
});

test("a whole-file gap needs no lines", async () => {
  assert.deepEqual(await run([gap({ location: { file: "src/a.ts" } })]), []);
});

test("a file that does not exist in this version, a deleted one included", async () => {
  assert.deepEqual(await run([gap({ location: { file: "src/gone.ts" } })]), [
    "gaps[0].location.file: src/gone.ts does not exist in this version",
  ]);
  assert.deepEqual(await run([gap({ location: { file: "src/nowhere.ts" } })]), [
    "gaps[0].location.file: src/nowhere.ts does not exist in this version",
  ]);
});

test("startLine after endLine", async () => {
  const g = gap({ location: { file: "src/a.ts", startLine: 3, endLine: 2 } });
  assert.deepEqual(await run([g]), ["gaps[0].location: startLine 3 is after endLine 2"]);
});

test("endLine past the end of the file", async () => {
  const g = gap({ location: { file: "src/a.ts", startLine: 2, endLine: 9 } });
  assert.deepEqual(await run([g]), [
    "gaps[0].location: endLine 9 is past the end of src/a.ts (3 lines)",
  ]);
});

test("evidence not in the file; one with … is matched piece by piece", async () => {
  assert.deepEqual(await run([gap({ evidence: "const b = 2;" })]), [
    'gaps[0].evidence: not found in src/a.ts: "const b = 2;"; copy the code exactly, and write … where you leave something out',
  ]);
  assert.deepEqual(await run([gap({ evidence: "const a = 1;\n…\nreturn a;" })]), []);
});

test("a file listed as not examined: by the scope, by the draft, or a binary file", async () => {
  const msg = (f: string) => `gaps[0].location.file: ${f} is listed as not examined`;
  const at = (f: string) => gap({ location: { file: f }, evidence: "skip" });
  assert.deepEqual(
    await run([at("src/skip.ts")], undefined, [
      { path: "src/skip.ts", reason: "ignored", detail: "g" },
    ]),
    [msg("src/skip.ts")],
  );
  assert.deepEqual(
    await run([at("src/skip.ts")], [{ path: "src/skip.ts", reason: "not-reached" }]),
    [msg("src/skip.ts")],
  );
  assert.deepEqual(await run([gap({ location: { file: "img/logo.png" }, evidence: "png" })]), [
    msg("img/logo.png"),
  ]);
});

test("an existing test that is not in the project", async () => {
  const g = gap({
    existing: [
      { file: "src/a.test.ts", note: "covers it" },
      { file: "src/missing.test.ts", note: "n" },
    ],
  });
  assert.deepEqual(await run([g]), [
    "gaps[0].existing[1].file: src/missing.test.ts does not exist in this version",
  ]);
});

test("a suggested test may go in a file that does not exist yet", async () => {
  const g = gap({
    tests: [{ name: "n", kind: "unit", file: "src/brand-new.test.ts", checks: "c" }],
  });
  assert.deepEqual(await run([g]), []);
});

test("not-reached entries: a file the target does not change, one the scope lists, one listed twice, another reason", async () => {
  const scope: NotReviewed[] = [{ path: "src/skip.ts", reason: "ignored", detail: "g" }];
  assert.deepEqual(
    await run(
      [],
      [
        { path: "src/untouched.ts", reason: "not-reached" },
        { path: "src/skip.ts", reason: "not-reached" },
        { path: "src/b.ts", reason: "not-reached" },
        { path: "src/b.ts", reason: "not-reached" },
        { path: "src/a.ts", reason: "binary" },
      ],
      scope,
    ),
    [
      "notReviewed[0].path: src/untouched.ts is not changed by this target",
      "notReviewed[1].path: src/skip.ts is already listed by the scope (ignored)",
      "notReviewed[3].path: src/b.ts is listed twice",
      "notReviewed[4].reason: the scope lists ignored, binary and too-large files; only not-reached belongs in the draft",
    ],
  );
});

test("several problems come out in draft order", async () => {
  const found = await run([
    gap({ evidence: "nope" }),
    gap(),
    gap({ location: { file: "src/nowhere.ts" } }),
  ]);
  assert.equal(found.length, 2);
  assert.ok(found[0]?.startsWith("gaps[0].evidence:"));
  assert.ok(found[1]?.startsWith("gaps[2].location.file:"));
});
