import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { gapCase, passingGaps } from "./eval/gap-fixtures.ts";

const script = resolve("src/dev/eval-gap-check.ts");
const run = (...args: string[]) =>
  spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

const { description, expected, notGaps } = gapCase();
const CASE = { description, expected, notGaps };

function setup(runs: Record<string, string>, caseJson: unknown = CASE) {
  const root = mkdtempSync(join(tmpdir(), "tars-gapcheck-"));
  const cases = join(root, "cases");
  const results = join(root, "results");
  mkdirSync(join(cases, "r", "c"), { recursive: true });
  if (caseJson !== null)
    writeFileSync(join(cases, "r", "c", "case.json"), JSON.stringify(caseJson));
  mkdirSync(join(results, "r", "c"), { recursive: true });
  for (const [name, text] of Object.entries(runs))
    writeFileSync(join(results, "r", "c", name), text);
  return { cases, results };
}

const good = passingGaps();
const bad = passingGaps((r) => {
  (r.gaps[0] as { risk: string }).risk = "low";
});
const two = () =>
  setup({
    "run-1.json": JSON.stringify(good.json),
    "run-1.md": good.md,
    "run-1.answer.txt": `${good.block}\n`,
    "run-2.json": JSON.stringify(bad.json),
    "run-2.md": bad.md,
  });

test("reports each check, the seeds and the failing run", () => {
  const { cases, results } = two();
  const r = run(results, "--cases", cases);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\(1 cases, 2 runs\)/);
  assert.match(r.stdout, /all checks\s+1\/2/);
  assert.match(r.stdout, /E1 {2}2\/2 {2}Discount\.java:45-55/);
  assert.match(r.stdout, /run-2\.json {2}risk/);
});

test("--json has totals, seeds and the runs", () => {
  const { cases, results } = two();
  const out = JSON.parse(run(results, "--cases", cases, "--json").stdout);
  assert.deepEqual(out.all, { passed: 1, runs: 2 });
  assert.deepEqual(out.checks.answer, { passed: 1, runs: 1 });
  assert.deepEqual(out.cases[0].seeds, [{ id: "E1", found: 2, runs: 2 }]);
  assert.deepEqual(
    out.cases[0].runs.map((x: { after: number | null; other: number }) => [x.after, x.other]),
    [
      [0, 2],
      [null, 2],
    ],
  );
  assert.equal(out.cases[0].runs[1].failed[0].check, "risk");
});

test("usage problems exit 2 with one line on stderr", () => {
  const fail = (r: ReturnType<typeof run>, text: RegExp) => {
    assert.equal(r.status, 2);
    assert.match(r.stderr, text);
    assert.equal(r.stdout, "");
  };
  const { cases, results } = two();
  fail(run(), /^eval-gap-check: usage/);
  fail(run(join(results, "nope"), "--cases", cases), /^eval-gap-check: .*no such folder/);
  fail(run(results, "--cases", cases, "--bogus"), /^eval-gap-check: /);
  fail(run(setup({}).results, "--cases", cases), /no test-gap report found/);
  const other = setup({ "run-1.json": "{}" }, null);
  fail(run(other.results, "--cases", other.cases), /r\/c: no case\.json/);
  const invalid = setup({ "run-1.json": "{}" }, { ...CASE, extra: 1 });
  fail(run(invalid.results, "--cases", invalid.cases), /r\/c\/case\.json: unknown key extra/);
});
