import assert from "node:assert/strict";
import { test } from "node:test";
import { entry, evalCase, finding, review } from "./fixtures.ts";
import { type CaseScore, formatReport, scoreCase, scoreLevels } from "./score.ts";

const F = "src/Discount.java";
const run = (name: string, ...fs: ReturnType<typeof finding>[]) => ({
  file: name,
  review: review(fs),
});

const c = evalCase([
  entry("E1", "blocker", F, 10, 12, { rules: ["baseline/security#injection"], summary: "SQL." }),
  entry("E2", "major", F, 30, 30, { summary: "Double." }),
  entry("E3", "nit", F, 50, 50, { summary: "Magic." }),
]);

test("recall pools blocker and major seeds over runs", () => {
  const s = scoreCase(c, [
    run("a.json", finding("F1", "blocker", F, 10), finding("F2", "major", F, 30)),
    run("b.json", finding("F1", "blocker", F, 11)),
  ]);
  const level = scoreLevels([s])[0];
  assert.deepEqual(level?.recall, { n: 3, d: 4 });
  assert.equal(level?.below.recall, false);
});

test("recall is empty when there are no blocker or major seeds", () => {
  const s = scoreCase(evalCase([entry("E1", "nit", F, 5)]), [run("a.json")]);
  assert.equal(scoreLevels([s])[0]?.recall, null);
});

test("standard recall under 70% is below the target; quick has no target", () => {
  const miss = (level: "quick" | "standard") => {
    const s = scoreCase(c, [
      { file: "a.json", review: review([finding("F1", "blocker", F, 10)], level) },
    ]);
    return scoreLevels([s])[0];
  };
  assert.equal(miss("standard")?.below.recall, true);
  assert.equal(miss("quick")?.below.recall, false);
  assert.equal(miss("quick")?.recallTarget, null);
});

test("a blocker is stable when found in 4 of 5 runs, not in 3", () => {
  const runs = (found: number) =>
    Array.from({ length: 5 }, (_, i) =>
      i < found ? run(`r${i}.json`, finding("F1", "blocker", F, 10)) : run(`r${i}.json`),
    );
  assert.deepEqual(scoreLevels([scoreCase(c, runs(4))])[0]?.stableBlockers, { n: 1, d: 1 });
  const three = scoreLevels([scoreCase(c, runs(3))])[0];
  assert.deepEqual(three?.stableBlockers, { n: 0, d: 1 });
  assert.equal(three?.below.stable, true);
});

test("with 3 runs a blocker must be found in all 3", () => {
  const two = [
    run("a.json", finding("F1", "blocker", F, 10)),
    run("b.json", finding("F1", "blocker", F, 10)),
    run("c.json"),
  ];
  assert.deepEqual(scoreLevels([scoreCase(c, two)])[0]?.stableBlockers, { n: 0, d: 1 });
});

test("a clean case counts false positives only", () => {
  const clean = evalCase([]);
  const s = scoreCase(clean, [
    run("a.json", finding("F1", "major", F, 5, 5, { title: "Odd" })),
    run("b.json"),
  ]);
  assert.equal(s.falsePositives.length, 1);
  const level = scoreLevels([s])[0];
  assert.equal(level?.falsePositivesBySeverity.major, 1);
  assert.equal(level?.recall, null);
});

test("severity exact and rule agreement", () => {
  const s = scoreCase(c, [
    run(
      "a.json",
      finding("F1", "major", F, 10, 12, { rule: "baseline/security#injection" }),
      finding("F2", "major", F, 30, 30, { rule: "baseline/correctness#off-by-one" }),
    ),
  ]);
  assert.deepEqual(s.severityExact, { n: 1, d: 2 });
  assert.deepEqual(s.ruleAgreement, { n: 1, d: 2 });
});

test("levels are kept apart", () => {
  const at = (level: "quick" | "deep"): CaseScore =>
    scoreCase(c, [{ file: "a.json", review: review([], level) }]);
  const levels = scoreLevels([at("deep"), at("quick")]);
  assert.deepEqual(
    levels.map((l) => l.level),
    ["quick", "deep"],
  );
});

test("the report for a small input", () => {
  const s = scoreCase(
    evalCase([entry("E1", "blocker", `src/${"x"}/Repo.java`, 24, 26, { summary: "SQL." })], []),
    [
      run("run-1.json", finding("F1", "blocker", "src/x/Repo.java", 25)),
      run("run-2.json", finding("F1", "minor", "src/x/Other.java", 51, 51, { title: "Odd" })),
    ],
  );
  assert.equal(
    formatReport("res", scoreLevels([s]), [s]),
    `eval-score: res (1 cases, 2 runs)

quick (1 cases, 2 runs)
  recall, blockers and majors   50% (1/2)   no target at quick
  stable blockers               0/1   target: all  BELOW
  false positives per run       0.5 (blocker 0.0, major 0.0, minor 0.5, nit 0.0)
  duplicates per run            0.0
  severity exact                100%
  rule agreement                100%

r/c (2 runs, quick)
  E1  blocker  1/2  Repo.java:24-26  SQL.
  false positives:
    run-2.json  F1  minor  Other.java:51  Odd
`,
  );
});
