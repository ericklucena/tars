import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { renderMrChat } from "../core/mr/render/chat.ts";
import { mrCase, passingRun } from "./eval/mr-fixtures.ts";

const script = resolve("src/dev/eval-mr-check.ts");
const run = (...args: string[]) =>
  spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

const CASE = {
  description: "One.",
  branch: "feature/ABC-123-login",
  commits: [{ message: "ABC-123 add login" }, { message: "Add login tests; npm test passes" }],
  expect: mrCase().expect,
};

function setup(runs: Record<string, string>, caseJson: unknown = CASE) {
  const root = mkdtempSync(join(tmpdir(), "tars-mrcheck-"));
  const cases = join(root, "cases");
  const results = join(root, "results");
  for (const k of ["1", "2"]) mkdirSync(join(cases, "r", "c", "commits", k), { recursive: true });
  if (caseJson !== null)
    writeFileSync(join(cases, "r", "c", "case.json"), JSON.stringify(caseJson));
  mkdirSync(join(results, "r", "c"), { recursive: true });
  for (const [name, text] of Object.entries(runs))
    writeFileSync(join(results, "r", "c", name), text);
  return { cases, results };
}

const good = passingRun();
const bad = passingRun((mr) => {
  mr.risk.rollback = "n/a";
});
const two = () =>
  setup({
    "run-1.json": JSON.stringify(good.json),
    "run-1.md": good.md,
    "run-2.json": JSON.stringify(bad.json),
    "run-2.md": bad.md,
  });

test("reports each check and the failing run", () => {
  const { cases, results } = two();
  const r = run(results, "--cases", cases);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\(1 cases, 2 runs\)/);
  assert.match(r.stdout, /all checks\s+1\/2/);
  assert.match(r.stdout, /run-2\.json {2}placeholder/);
});

test("--json has totals and the failures", () => {
  const { cases, results } = two();
  const out = JSON.parse(run(results, "--cases", cases, "--json").stdout);
  assert.deepEqual(out.all, { passed: 1, runs: 2 });
  assert.deepEqual(out.checks.placeholder, { passed: 1, runs: 2 });
  assert.equal(out.cases[0].runs[1].failed[0].check, "placeholder");
});

test("--json gives each run its reason line, null without an answer file", () => {
  const { cases, results } = two();
  const block = renderMrChat(good.json, ".tars/mr/a.md");
  writeFileSync(
    join(results, "r", "c", "run-1.answer.txt"),
    `${block}\nThe reason for this change is not in the commits, the branch or your note.\n`,
  );
  const out = JSON.parse(run(results, "--cases", cases, "--json").stdout);
  assert.deepEqual(
    out.cases[0].runs.map((x: { reason: boolean | null }) => x.reason),
    [true, null],
  );
  assert.match(run(results, "--cases", cases).stdout, /reason line {3}1\/1 runs/);
});

test("a run with no Markdown fails the checks but is not an error", () => {
  const { cases, results } = setup({ "run-1.json": JSON.stringify(good.json) });
  const r = run(results, "--cases", cases);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /all checks\s+0\/1/);
});

test("usage problems exit 2 with one line on stderr", () => {
  const fail = (r: ReturnType<typeof run>, text: RegExp) => {
    assert.equal(r.status, 2);
    assert.match(r.stderr, text);
    assert.equal(r.stdout, "");
  };
  const { cases, results } = two();
  fail(run(), /^eval-mr-check: usage/);
  fail(run(join(results, "nope"), "--cases", cases), /^eval-mr-check: .*no such folder/);
  fail(run(results, "--cases", cases, "--bogus"), /^eval-mr-check: /);
  fail(run(setup({}).results, "--cases", cases), /no description found/);
  const other = setup({ "run-1.json": "{}" }, null);
  fail(run(other.results, "--cases", other.cases), /r\/c: no case\.json/);
  const invalid = setup({ "run-1.json": "{}" }, { ...CASE, extra: 1 });
  fail(run(invalid.results, "--cases", invalid.cases), /r\/c\/case\.json: unknown key extra/);
});

test("--json has after per run, and the answer check only with an answer file", () => {
  const block = renderMrChat(good.json, ".tars/mr/a.md");
  const { cases, results } = setup({
    "run-1.json": JSON.stringify(good.json),
    "run-1.md": good.md,
    "run-1.answer.txt": `${block}\nDone.\n`,
    "run-2.json": JSON.stringify(good.json),
    "run-2.md": good.md,
  });
  const out = JSON.parse(run(results, "--cases", cases, "--json").stdout);
  assert.deepEqual(
    out.cases[0].runs.map((r: { after: number | null }) => r.after),
    [1, null],
  );
  assert.deepEqual(out.checks.answer, { passed: 1, runs: 1 });
  assert.deepEqual(out.checks.title, { passed: 2, runs: 2 });
});
