import assert from "node:assert/strict";
import { test } from "node:test";
import type { Level, Mismatch, Review, TicketAlignment } from "../../core/review/types.ts";
import { alignmentLevels, matchMismatches, scoreCaseAlignment } from "./alignment.ts";
import type { EvalCase, ExpectedMismatch } from "./case.ts";
import { evalCase, review } from "./fixtures.ts";
import { formatReport, scoreCase, scoreLevels } from "./score.ts";

const F = "src/Repo.java";
const exp = (id: string, kind: ExpectedMismatch["kind"], over: Partial<ExpectedMismatch> = {}) => ({
  id,
  kind,
  file: F,
  startLine: 10,
  endLine: 20,
  summary: `Expected ${id}`,
  ...over,
});
const mismatch = (id: string, kind: Mismatch["kind"], over: Partial<Mismatch> = {}): Mismatch => ({
  id,
  kind,
  title: `Mismatch ${id}`,
  detail: "Detail.",
  ...(kind === "beyond" ? {} : { criterion: "A criterion" }),
  location: { file: F, startLine: 12, endLine: 14 },
  ...over,
});

const caseWith = (mismatches: ExpectedMismatch[]): EvalCase => ({
  ...evalCase([]),
  alignment: { mismatches },
});
const alignedReview = (alignment: TicketAlignment, level: Level = "standard"): Review => ({
  ...review([], level),
  ticketAlignment: alignment,
});
const checked = (mismatches: Mismatch[], level: Level = "standard") =>
  alignedReview(
    {
      status: "checked",
      ticket: { key: "ABC-1", url: null, summary: "S" },
      compared: ["A criterion"],
      mismatches,
    },
    level,
  );

test("a mismatch matches on kind and file, with the lines widened by 3", () => {
  const run = (m: Mismatch) => matchMismatches([exp("M1", "unmet")], [m]);
  assert.equal(run(mismatch("M1", "unmet")).matched.length, 1);
  assert.equal(
    run(mismatch("M1", "unmet", { location: { file: F, startLine: 23, endLine: 25 } })).matched
      .length,
    1,
  );
  assert.equal(
    run(mismatch("M1", "unmet", { location: { file: F, startLine: 24, endLine: 25 } })).matched
      .length,
    0,
  );
  assert.equal(run(mismatch("M1", "partial")).matched.length, 0, "another kind");
  assert.equal(
    run(mismatch("M1", "unmet", { location: { file: "src/Other.java" } })).matched.length,
    0,
  );
  assert.equal(
    run(mismatch("M1", "unmet", { location: undefined })).matched.length,
    0,
    "no location",
  );
});

test("a mismatch or an entry with no lines matches on kind and file", () => {
  const noLines = mismatch("M1", "unmet", { location: { file: F } });
  assert.equal(matchMismatches([exp("M1", "unmet")], [noLines]).matched.length, 1);
  const bare = exp("M1", "beyond", { startLine: undefined, endLine: undefined });
  assert.equal(matchMismatches([bare], [mismatch("M1", "beyond")]).matched.length, 1);
});

test("matching is one to one, the largest overlap first, and what is left is false", () => {
  const entries = [exp("M1", "unmet", { startLine: 10, endLine: 12 })];
  const near = mismatch("M1", "unmet", { location: { file: F, startLine: 14, endLine: 15 } });
  const on = mismatch("M2", "unmet", { location: { file: F, startLine: 10, endLine: 11 } });
  const r = matchMismatches(entries, [near, on, mismatch("M3", "unmet")]);
  assert.deepEqual(
    r.matched.map((e) => e.id),
    ["M1"],
  );
  assert.deepEqual(
    r.falses.map((m) => m.id),
    ["M1", "M3"],
    "the overlapping one was taken",
  );
});

test("per case: checked runs, found entries and false mismatches", () => {
  const c = caseWith([exp("M1", "unmet"), exp("M2", "partial")]);
  const a = scoreCaseAlignment(c, [
    { file: "run-1.json", review: checked([mismatch("M1", "unmet"), mismatch("M2", "beyond")]) },
    { file: "run-2.json", review: checked([mismatch("M1", "unmet"), mismatch("M2", "partial")]) },
    { file: "run-3.json", review: alignedReview({ status: "skipped", reason: "No." }) },
    { file: "run-4.json", review: alignedReview({ status: "not-run" }) },
  ]);
  assert.equal(a?.runs, 4);
  assert.equal(a?.checked, 2);
  assert.deepEqual(
    a?.expected.map((e) => [e.id, e.found]),
    [
      ["M1", 2],
      ["M2", 1],
    ],
  );
  assert.deepEqual(
    a?.falseMismatches.map((m) => [m.run, m.id, m.kind]),
    [["run-1.json", "M2", "beyond"]],
  );
});

test("a clean case: any mismatch is false, none is a pass", () => {
  const c = caseWith([]);
  const a = scoreCaseAlignment(c, [
    { file: "run-1.json", review: checked([]) },
    { file: "run-2.json", review: checked([mismatch("M1", "beyond")]) },
  ]);
  assert.equal(a?.falseMismatches.length, 1);
  const level = alignmentLevels([{ level: "standard", alignment: a }])[0];
  assert.equal(level?.recall, null);
  assert.deepEqual(level?.checked, { n: 2, d: 2 });
  assert.equal(level?.falseMismatches, 1);
});

test("a case with no alignment has none, and levels pool cases per level", () => {
  assert.equal(scoreCaseAlignment(evalCase([]), [{ file: "a.json", review: review([]) }]), null);
  const a = scoreCaseAlignment(caseWith([exp("M1", "unmet")]), [
    { file: "run-1.json", review: checked([mismatch("M1", "unmet")], "deep") },
  ]);
  const levels = alignmentLevels([
    { level: "deep", alignment: a },
    { level: "deep", alignment: a },
    { level: "quick", alignment: a },
    { level: "standard", alignment: null },
  ]);
  assert.deepEqual(
    levels.map((l) => [l.level, l.cases, l.runs]),
    [["deep", 2, 2]],
  );
  assert.deepEqual(levels[0]?.recall, { n: 2, d: 2 });
});

test("the report has the section only for cases with a ticket; quick has none", () => {
  const plain = scoreCase(evalCase([]), [{ file: "a.json", review: review([], "standard") }]);
  const before = formatReport("x", scoreLevels([plain]), [plain]);
  assert.ok(!before.includes("ticket alignment"));
  const ticket = scoreCase(caseWith([exp("M1", "unmet")]), [
    { file: "run-1.json", review: checked([mismatch("M1", "unmet")]) },
  ]);
  const text = formatReport("x", scoreLevels([ticket]), [ticket]);
  assert.match(text, /ticket alignment \(standard, 1 cases, 1 runs\)/);
  assert.match(text, /checked\s+100% \(1\/1\)/);
  assert.match(text, /mismatch recall\s+100% \(1\/1\)/);
  assert.match(text, /false mismatches per run\s+0\.0/);
  const quick = scoreCase(caseWith([exp("M1", "unmet")]), [
    { file: "run-1.json", review: alignedReview({ status: "not-run" }, "quick") },
  ]);
  assert.ok(!formatReport("x", scoreLevels([quick]), [quick]).includes("ticket alignment"));
});
