import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const script = resolve("src/dev/eval-answers.ts");
const run = (...args: string[]) =>
  spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

function setup(manifest: unknown) {
  const results = mkdtempSync(join(tmpdir(), "tars-answers-"));
  if (manifest !== null) writeFileSync(join(results, "eval-run.json"), JSON.stringify(manifest));
  const dir = join(results, "r", "c");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "run-1.log"), "noise\nTASK RESULT\nthe answer\n");
  writeFileSync(join(dir, "run-2.log"), "no marker\n");
  writeFileSync(join(dir, "run-3.log"), "TASK RESULT\nnew\n");
  writeFileSync(join(dir, "run-3.answer.txt"), "kept\n");
  return { results, dir };
}

test("writes an answer for each log without one", () => {
  const { results, dir } = setup({ tool: "junie" });
  const r = run(results);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, "eval-answers: 1 written, 1 without an answer\n");
  assert.equal(readFileSync(join(dir, "run-1.answer.txt"), "utf8"), "the answer\n");
  assert.equal(existsSync(join(dir, "run-2.answer.txt")), false);
  assert.equal(readFileSync(join(dir, "run-3.answer.txt"), "utf8"), "kept\n");
});

test("takes the tool from the manifest, Junie when it has none", () => {
  const claude = setup({ tool: "claude" });
  run(claude.results);
  assert.match(readFileSync(join(claude.dir, "run-2.answer.txt"), "utf8"), /^no marker/);
  const old = setup({ junie: "26.12.1" });
  run(old.results);
  assert.equal(existsSync(join(old.dir, "run-2.answer.txt")), false);
});

test("usage problems exit 2 with one line on stderr", () => {
  const fail = (r: ReturnType<typeof run>, text: RegExp) => {
    assert.equal(r.status, 2);
    assert.match(r.stderr, text);
    assert.equal(r.stdout, "");
  };
  fail(run(), /^eval-answers: usage/);
  fail(run(join(tmpdir(), "tars-nope-folder")), /no such folder/);
  fail(run(setup(null).results), /no eval-run\.json/);
});
