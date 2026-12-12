import assert from "node:assert/strict";
import { test } from "node:test";
import { target } from "../mr/test-data.ts";
import { buildTestGaps, type DraftGap, type TestGapsDraft } from "./draft.ts";
import { TEST_GAPS_SCHEMA_VERSION } from "./types.ts";
import { validateTestGaps } from "./validate.ts";

const NOW = new Date(2026, 11, 12, 10, 0, 0);

const gap = (file: string, over: Partial<DraftGap> = {}): DraftGap => ({
  risk: "medium",
  title: "t",
  detail: "d",
  location: { file, startLine: 1, endLine: 2 },
  evidence: "e",
  existing: [],
  tests: [{ name: "n", kind: "unit", file: "src/x.test.ts", checks: "c" }],
  ...over,
});

const context = {
  stacks: ["react-vite"],
  layers: [
    {
      layer: "project" as const,
      sources: [
        {
          layer: "project" as const,
          id: "AGENTS.md",
          path: "/work/app/AGENTS.md",
          bytes: 10,
          kind: "agents" as const,
        },
      ],
    },
  ],
  warnings: ["context warning"],
};

const build = (gaps: DraftGap[], over: Partial<TestGapsDraft> = {}) =>
  buildTestGaps({
    draft: { headline: "h", gaps, ...over },
    target: target(),
    scope: [],
    context,
    version: "0.3.0",
    now: NOW,
  });

const order = (gaps: DraftGap[]) => build(gaps).gaps.map((g) => g.title);

test("the script fills what the model does not write, and the report validates", () => {
  const r = build([gap("src/app.ts")]);
  assert.equal(r.schemaVersion, TEST_GAPS_SCHEMA_VERSION);
  assert.deepEqual(r.tool, { name: "tars", version: "0.3.0" });
  assert.match(r.createdAt, /^2026-12-12T10:00:00[+-]\d\d:\d\d$/);
  assert.equal(r.summary.headline, "h");
  assert.deepEqual(validateTestGaps(r), []);
});

test("the target loses root, commits and warnings; warnings are the target's then the context's", () => {
  const r = build([]);
  for (const key of ["root", "commits", "warnings"]) assert.ok(!(key in r.target), key);
  assert.deepEqual(r.warnings, ["something to know", "context warning"]);
});

test("sources are recorded without path and bytes", () => {
  const r = build([]);
  assert.deepEqual(r.context, {
    stacks: ["react-vite"],
    sources: [{ layer: "project", id: "AGENTS.md", kind: "agents" }],
  });
});

test("counts follow the gaps; ids follow the order", () => {
  const r = build([
    gap("src/a.ts", { risk: "low", title: "c" }),
    gap("src/a.ts", { risk: "high", title: "a" }),
    gap("src/a.ts", { risk: "low", title: "d" }),
  ]);
  assert.deepEqual(r.summary.counts, { high: 1, medium: 0, low: 2 });
  assert.deepEqual(
    r.gaps.map((g) => [g.id, g.risk]),
    [
      ["G1", "high"],
      ["G2", "low"],
      ["G3", "low"],
    ],
  );
});

test("sorted by risk first", () => {
  assert.deepEqual(
    order([
      gap("src/app.ts", { risk: "low", title: "l" }),
      gap("src/app.ts", { risk: "high", title: "h" }),
      gap("src/app.ts", { risk: "medium", title: "m" }),
    ]),
    ["h", "m", "l"],
  );
});

test("then changed before not changed, whatever the file name", () => {
  assert.deepEqual(
    order([gap("src/untouched.ts", { title: "u" }), gap("src/renamed.ts", { title: "c" })]),
    ["c", "u"],
  );
});

test("then file, then a whole-file gap before lines, then line, then title", () => {
  assert.deepEqual(
    order([
      gap("src/app.ts", {
        title: "late",
        location: { file: "src/app.ts", startLine: 9, endLine: 9 },
      }),
      gap("src/app.ts", { title: "whole", location: { file: "src/app.ts" } }),
      gap("src/app.ts", {
        title: "early",
        location: { file: "src/app.ts", startLine: 2, endLine: 3 },
      }),
      gap("src/app.test.ts", { title: "other file" }),
    ]),
    ["other file", "whole", "early", "late"],
  );
  assert.deepEqual(order([gap("src/app.ts", { title: "b" }), gap("src/app.ts", { title: "a" })]), [
    "a",
    "b",
  ]);
});

test("gaps equal on every key keep the draft's order", () => {
  const r = build([
    gap("src/app.ts", { detail: "first" }),
    gap("src/app.ts", { detail: "second" }),
  ]);
  assert.deepEqual(
    r.gaps.map((g) => g.detail),
    ["first", "second"],
  );
});

test("changed: modified, added and renamed files; not a deleted or an unlisted one", () => {
  const r = build(
    ["src/app.ts", "src/app.test.ts", "src/renamed.ts", "src/gone.ts", "src/other.ts"].map((f, i) =>
      gap(f, { title: `t${i}` }),
    ),
  );
  const changed = Object.fromEntries(r.gaps.map((g) => [g.location.file, g.changed]));
  assert.deepEqual(changed, {
    "src/app.ts": true,
    "src/app.test.ts": true,
    "src/renamed.ts": true,
    "src/gone.ts": false,
    "src/other.ts": false,
  });
});

test("coverage merges the scope and the draft's entries, sorted by path", () => {
  const r = buildTestGaps({
    draft: {
      headline: "h",
      gaps: [],
      notReviewed: [{ path: "src/b.ts", reason: "not-reached", detail: "ran out" }],
    },
    target: target(),
    scope: [
      { path: "z.lock", reason: "ignored", detail: "**/*.lock" },
      { path: "a.png", reason: "binary" },
    ],
    context,
    version: "0.3.0",
    now: NOW,
  });
  assert.deepEqual(
    r.coverage.notReviewed.map((n) => n.path),
    ["a.png", "src/b.ts", "z.lock"],
  );
  assert.deepEqual(validateTestGaps(r), []);
});
