import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CaseError, listCases, loadCase } from "./case.ts";

const good = {
  id: "E1",
  severity: "major",
  file: "src/A.java",
  startLine: 3,
  endLine: 4,
  side: "new",
  evidence: "x",
  rules: ["baseline/general"],
  summary: "Seed.",
};

async function write(body: unknown, raw = false): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "tars-cases-"));
  await mkdir(join(dir, "r", "c"), { recursive: true });
  await writeFile(join(dir, "r", "c", "case.json"), raw ? String(body) : JSON.stringify(body));
  return dir;
}

async function refused(body: unknown, message: RegExp, raw = false): Promise<void> {
  const dir = await write(body, raw);
  await assert.rejects(loadCase(dir, "r", "c"), (e) => {
    assert.ok(e instanceof CaseError);
    assert.match(e.message, /^r\/c\/case\.json: /);
    assert.match(e.message, message);
    return true;
  });
}

test("a valid case loads, with defaults", async () => {
  const dir = await write({ description: "One.", expected: [good] });
  const c = await loadCase(dir, "r", "c");
  assert.equal(c.repo, "r");
  assert.deepEqual(c.deleted, []);
  assert.deepEqual(c.acceptable, []);
  assert.equal(c.expected[0]?.id, "E1");
});

test("an acceptable entry may leave out the severity", async () => {
  const { severity, ...a } = { ...good, id: "A1" };
  const dir = await write({ description: "One.", expected: [], acceptable: [a] });
  assert.equal((await loadCase(dir, "r", "c")).acceptable[0]?.severity, undefined);
});

test("missing description", () => refused({ expected: [] }, /description/));
test("unknown key", () =>
  refused({ description: "d", expected: [], extra: 1 }, /unknown key extra/));
test("unknown entry key", () =>
  refused({ description: "d", expected: [{ ...good, nope: 1 }] }, /unknown key nope/));
test("bad side", () =>
  refused({ description: "d", expected: [{ ...good, side: "left" }] }, /side/));
test("startLine after endLine", () =>
  refused(
    { description: "d", expected: [{ ...good, startLine: 9 }] },
    /startLine is after endLine/,
  ));
test("duplicate id", () =>
  refused({ description: "d", expected: [good, good] }, /duplicate id E1/));
test("an E id in acceptable", () =>
  refused({ description: "d", expected: [], acceptable: [good] }, /must look like A1/));
test("a seed with no severity", () => {
  const { severity, ...seed } = good;
  return refused({ description: "d", expected: [seed] }, /severity/);
});
test("empty rules", () =>
  refused({ description: "d", expected: [{ ...good, rules: [] }] }, /at least one rule/));
test("a project rule is refused", () =>
  refused(
    { description: "d", expected: [{ ...good, rules: ["project:AGENTS.md"] }] },
    /not a bundled rule reference/,
  ));
test("not JSON", () => refused("{nope", /not valid JSON/, true));

test("a missing case.json is named", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tars-cases-"));
  await assert.rejects(loadCase(dir, "r", "c"), /^Error: r\/c\/case\.json: no case\.json$/);
});

test("listCases is sorted", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tars-cases-"));
  for (const p of ["b/y", "a/z", "a/x"]) await mkdir(join(dir, p), { recursive: true });
  assert.deepEqual(await listCases(dir), [
    { repo: "a", name: "x" },
    { repo: "a", name: "z" },
    { repo: "b", name: "y" },
  ]);
});
