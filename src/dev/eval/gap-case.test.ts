import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadGapCase } from "./gap-case.ts";

const seed = {
  id: "E1",
  file: "src/A.java",
  startLine: 3,
  endLine: 5,
  evidence: "x",
  risks: ["high"],
  testFiles: ["src/test/ATest.java"],
  summary: "One.",
};
const notGap = { id: "N1", file: "src/test/ATest.java", summary: "A test." };
const valid = { description: "A case.", expected: [seed], notGaps: [notGap] };

async function load(json: unknown, raw?: string): Promise<ReturnType<typeof loadGapCase>> {
  const dir = await mkdtemp(join(tmpdir(), "tars-gapcase-"));
  await mkdir(join(dir, "r", "c"), { recursive: true });
  if (json !== null) await writeFile(join(dir, "r", "c", "case.json"), raw ?? JSON.stringify(json));
  return loadGapCase(dir, "r", "c");
}
const bad = (json: unknown, text: RegExp, raw?: string) =>
  assert.rejects(
    load(json, raw),
    (e: Error) => text.test(e.message) && e.message.startsWith("r/c/case.json: "),
  );

test("a valid case, and one with nothing seeded", async () => {
  const c = await load(valid);
  assert.deepEqual([c.expected.length, c.notGaps.length, c.deleted], [1, 1, []]);
  assert.deepEqual((await load({ ...valid, expected: [] })).expected, []);
  const withLines = { ...notGap, startLine: 1, endLine: 2, evidence: "y" };
  assert.equal((await load({ ...valid, notGaps: [withLines] })).notGaps[0]?.startLine, 1);
});

test("refused", async () => {
  await bad({ ...valid, extra: 1 }, /unknown key extra/);
  await bad({ ...valid, expected: [{ ...seed, extra: 1 }] }, /unknown key extra/);
  await bad({ ...valid, expected: [{ ...seed, id: "N1" }] }, /must look like E1/);
  await bad({ ...valid, notGaps: [{ ...notGap, id: "E1" }] }, /must look like N1/);
  await bad(
    {
      ...valid,
      notGaps: [
        { ...notGap, id: "N1" },
        { ...notGap, id: "N1" },
      ],
    },
    /duplicate id N1/,
  );
  await bad({ ...valid, expected: [{ ...seed, risks: [] }] }, /risks/);
  await bad({ ...valid, expected: [{ ...seed, risks: ["critical"] }] }, /risks/);
  await bad({ ...valid, expected: [{ ...seed, testFiles: [] }] }, /testFiles/);
  await bad({ ...valid, expected: [{ ...seed, testFiles: ["/abs/ATest.java"] }] }, /testFiles/);
  await bad({ ...valid, expected: [{ ...seed, startLine: 9 }] }, /startLine is after endLine/);
  await bad({ ...valid, expected: [{ ...seed, evidence: "" }] }, /evidence/);
  await bad({ ...valid, notGaps: [] }, /at least 1 entry/);
  await bad({ ...valid, notGaps: [{ ...notGap, startLine: 1, endLine: 2 }] }, /evidence/);
  await bad({ ...valid, notGaps: [{ ...notGap, evidence: "y" }] }, /startLine and endLine/);
  await bad({ ...valid, description: "a\nb" }, /description/);
  await bad({ ...valid, expected: "no" }, /expected: must be a list/);
  await bad({ ...valid, expected: [{ ...seed, file: "../x" }] }, /file/);
});

test("a missing or broken case.json", async () => {
  await bad(null, /no case\.json/);
  await bad({}, /not valid JSON/, "{nope");
  await bad([], /must be an object/);
});
