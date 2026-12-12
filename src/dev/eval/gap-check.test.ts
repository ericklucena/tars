import assert from "node:assert/strict";
import { test } from "node:test";
import type { TestGaps } from "../../core/test-gaps/types.ts";
import {
  checkGapRun,
  formatGapReport,
  type GapCaseResult,
  gapChecksOf,
  hits,
  matches,
} from "./gap-check.ts";
import { gapCase, passingGaps } from "./gap-fixtures.ts";

const check = (
  edit?: (r: TestGaps) => void,
  answer?: (block: string) => string | null,
  c = gapCase(),
) => {
  const run = passingGaps(edit);
  return checkGapRun(c, run.json, run.md, answer ? answer(run.block) : null);
};
const problems = (r: ReturnType<typeof check>) => r.failed.map((f) => `${f.check}: ${f.problem}`);
const g1 = (r: TestGaps) => r.gaps[0] as TestGaps["gaps"][number];

test("a report that follows the case passes every check", () => {
  const r = check();
  assert.deepEqual(r.failed, []);
  assert.deepEqual([r.found, r.other, r.after], [["E1"], 2, null]);
});

test("an invalid report fails every check, naming why under valid", () => {
  const c = gapCase();
  const all = gapChecksOf(false);
  const bad = checkGapRun(c, { nope: true }, "x", null);
  assert.deepEqual(
    bad.failed.map((f) => f.check),
    all,
  );
  assert.equal(bad.failed[1]?.problem, "not a valid report");
  assert.deepEqual(
    checkGapRun(c, undefined, "x", null).failed[0]?.problem,
    "the file is not valid JSON",
  );
  assert.equal(
    checkGapRun(c, passingGaps().json, null, null).failed[0]?.problem,
    "the Markdown file is missing",
  );
  assert.equal(checkGapRun(c, undefined, "x", "a").failed.length, all.length + 1);
});

test("found: the lines widened by 3 match, by 4 do not, a whole-file gap never", () => {
  const seed = gapCase().expected[0] as ReturnType<typeof gapCase>["expected"][number];
  const at = (s: number, e: number) => {
    const g = structuredClone(g1(passingGaps().json));
    g.location = { file: seed.file, startLine: s, endLine: e };
    return matches(g, seed);
  };
  assert.deepEqual([at(40, 42), at(56, 58), at(39, 41), at(59, 61)], [true, true, false, false]);
  const whole = structuredClone(g1(passingGaps().json));
  whole.location = { file: seed.file };
  assert.equal(matches(whole, seed), false);
  const missing = check((r) => {
    g1(r).location = { file: "src/other/File.java", startLine: 45, endLine: 55 };
  });
  assert.deepEqual(problems(missing), ["found: E1 not found"]);
});

test("risk and tests", () => {
  assert.deepEqual(
    problems(
      check((r) => {
        g1(r).risk = "medium";
        for (const t of g1(r).tests) delete t.code;
      }),
    ),
    ["risk: E1: risk medium; expected high"],
  );
  assert.deepEqual(
    problems(
      check((r) => {
        for (const t of g1(r).tests) t.file = "src/test/java/app/Other.java";
      }),
    ),
    ["tests: E1: no suggested test in src/test/java/app/DiscountTest.java"],
  );
  // two gaps on the code: one right is enough
  const two = check((r) => {
    const extra = structuredClone(g1(r));
    extra.risk = "low";
    for (const t of extra.tests) delete t.code;
    r.gaps.push(extra);
  });
  assert.deepEqual(two.failed, []);
});

test("notGaps: lines overlapping, a whole file, and a whole-file gap against lines", () => {
  const named = (loc: { file: string; startLine?: number; endLine?: number }) =>
    problems(
      check((r) => {
        (r.gaps[1] as TestGaps["gaps"][number]).location = loc;
      }),
    );
  assert.deepEqual(named({ file: "src/main/java/app/Tested.java", startLine: 8, endLine: 12 }), [
    "notGaps: G2 names N1 (Tested.java:8-12)",
  ]);
  assert.deepEqual(
    named({ file: "src/main/java/app/Tested.java", startLine: 10, endLine: 12 }),
    [],
  );
  assert.deepEqual(
    named({ file: "src/test/java/app/DiscountTest.java", startLine: 1, endLine: 2 }),
    ["notGaps: G2 names N2 (DiscountTest.java:1-2)"],
  );
  assert.deepEqual(named({ file: "src/main/java/app/Tested.java" }), []);
  assert.deepEqual(named({ file: "src/test/java/app/DiscountTest.java" }), [
    "notGaps: G2 names N2 (DiscountTest.java)",
  ]);
  const gap = g1(passingGaps().json);
  assert.equal(hits(gap, { id: "N9", file: "other", summary: "x" }), false);
});

test("limits", () => {
  const many = problems(
    check((r) => {
      for (let i = 0; i < 14; i++)
        r.gaps.push({
          ...structuredClone(g1(r)),
          id: `G${i + 4}`,
          risk: "low",
          tests: [{ name: "t", kind: "unit", file: "f", checks: "c" }],
        });
    }),
  );
  assert.ok(many.includes("limits: 17 gaps; at most 15"));
  const unchanged = problems(
    check((r) => {
      for (let i = 0; i < 5; i++)
        r.gaps.push({
          ...structuredClone(g1(r)),
          id: `G${i + 4}`,
          changed: false,
          tests: [{ name: "t", kind: "unit", file: "f", checks: "c" }],
        });
    }),
  );
  assert.ok(unchanged.includes("limits: 6 gaps in unchanged files; at most 5"));
  const tests = problems(
    check((r) => {
      const t = g1(r).tests[1] as TestGaps["gaps"][number]["tests"][number];
      g1(r).tests.push(t, t);
    }),
  );
  assert.deepEqual(tests, ["limits: G1: 4 tests; at most 3"]);
  assert.deepEqual(
    problems(
      check((r) => {
        (g1(r).tests[1] as TestGaps["gaps"][number]["tests"][number]).code = "x";
      }),
    ),
    ["limits: G1: code on test 2"],
  );
  assert.deepEqual(
    problems(
      check((r) => {
        const t = (r.gaps[1] as TestGaps["gaps"][number]).tests[0];
        if (t) t.code = "x";
      }),
    ),
    ["limits: G2: code on a medium gap"],
  );
});

test("answer", () => {
  const ans = (f: (block: string) => string) => problems(check(undefined, f));
  assert.deepEqual(
    ans((b) => b),
    [],
  );
  assert.deepEqual(check(undefined, (b) => `${b}\n`).after, 0);
  assert.deepEqual(
    ans((b) => `Humor line\n${b}`),
    [],
  );
  assert.deepEqual(
    ans((b) => `${b}\na\nb`),
    ["answer: 2 lines after the block; at most 1"],
  );
  assert.deepEqual(
    ans((b) => `${b}\n${"x".repeat(250)}`),
    ["answer: the line after the block is 250 characters; at most 200"],
  );
  assert.deepEqual(
    ans(() => "nothing"),
    ["answer: no chat block in the answer"],
  );
  // a high gap forbids a line after the block; with none, one line is fine
  assert.deepEqual(
    ans((b) => `${b}\nOne line.`),
    ["answer: a line after the block; none when there is a high gap"],
  );
  const noHigh = (r: TestGaps) => {
    r.gaps = r.gaps.filter((g) => g.risk !== "high");
    r.summary.counts.high = 0;
  };
  const r = check(noHigh, (b) => `${b}\nOne line.`, gapCase({ expected: [] }));
  assert.deepEqual(r.failed, []);
  assert.equal(r.after, 1);
});

test("the report: counts, seeds, other gaps and failures", () => {
  const good = check();
  const bad = check((r) => {
    g1(r).risk = "low";
  });
  const cases: GapCaseResult[] = [
    {
      repo: "r",
      case: "c",
      seeds: [{ id: "E1", summary: "Expired coupons.", where: "Discount.java:45-55", found: 2 }],
      runs: [
        {
          file: "run-1.json",
          failed: good.failed,
          checks: gapChecksOf(false),
          after: null,
          other: good.other,
        },
        {
          file: "run-2.json",
          failed: bad.failed,
          checks: gapChecksOf(true),
          after: 2,
          other: bad.other,
        },
      ],
    },
  ];
  const report = formatGapReport("out", cases);
  assert.match(report, /^eval-gap-check: out \(1 cases, 2 runs\)\n/);
  assert.match(report, /risk\s+1\/2/);
  assert.match(report, /answer\s+1\/1/);
  assert.match(report, /all checks\s+1\/2/);
  assert.match(report, /text after the block {3}1\/1 runs \(more than one line: 1\)/);
  assert.match(report, /other gaps per run {5}2\.0/);
  assert.match(report, /E1 {2}2\/2 {2}Discount\.java:45-55 {2}Expired coupons\./);
  assert.match(
    report,
    /r\/c \(2 runs\)\n {2}E1 .*\n {2}run-2\.json {2}risk\s+E1: risk low; expected high/,
  );
  assert.equal(report.match(/r\/c \(2 runs\)/g)?.length, 1, "one heading per case");
});
