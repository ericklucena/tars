import assert from "node:assert/strict";
import { test } from "node:test";
import type { DraftFinding } from "./draft.ts";
import { locatedLines, MAX_ORIGINAL, withOriginals } from "./original.ts";
import type { CodeSource } from "./source.ts";

test("locatedLines: one line, a range, and the last line with and without a final newline", () => {
  const text = "a\nb\nc\n";
  assert.equal(locatedLines(text, 2, 2), "b");
  assert.equal(locatedLines(text, 1, 3), "a\nb\nc");
  assert.equal(locatedLines(text, 3, 3), "c");
  assert.equal(locatedLines("a\nb\nc", 3, 3), "c");
});

test("locatedLines: CRLF loses its \\r, tabs and trailing spaces stay, empty lines are empty", () => {
  assert.equal(locatedLines("a\r\n\tb  \r\n\r\nc\r\n", 1, 3), "a\n\tb  \n");
  assert.equal(locatedLines("a\n\n\nb\n", 2, 3), "\n");
});

const finding = (over: Partial<DraftFinding> = {}): DraftFinding => ({
  severity: "major",
  area: "correctness",
  title: "t",
  detail: "d",
  location: { file: "src/a.ts", startLine: 2, endLine: 3, side: "new" },
  evidence: "e",
  suggestion: { text: "s", code: "fixed" },
  confidence: "high",
  rule: "baseline/general",
  ...over,
});

const source = (files: Record<string, string>): CodeSource =>
  ({ text: async (path: string) => files[path] ?? null }) as unknown as CodeSource;

test("withOriginals: a finding with code gets the exact lines", async () => {
  const [f] = await withOriginals([finding()], source({ "src/a.ts": "one\ntwo\nthree\nfour\n" }));
  assert.deepEqual(f?.suggestion, { text: "s", code: "fixed", original: "two\nthree" });
});

test("withOriginals: text only, a whole file and the old side are untouched", async () => {
  const src = source({ "src/a.ts": "one\ntwo\nthree\n" });
  const textOnly = finding({ suggestion: { text: "s" } });
  const whole = finding({ location: { file: "src/a.ts" } });
  const old = finding({ location: { file: "src/a.ts", startLine: 1, endLine: 1, side: "old" } });
  const none = finding({ suggestion: undefined });
  const out = await withOriginals([textOnly, whole, old, none], src);
  assert.deepEqual(out, [textOnly, whole, old, none]);
});

test("withOriginals: 4000 characters keeps the key, 4001 leaves it out", async () => {
  const at = (n: number) => source({ "src/a.ts": `x\n${"y".repeat(n)}\nz\n` });
  const f = finding({ location: { file: "src/a.ts", startLine: 2, endLine: 2, side: "new" } });
  const [ok] = await withOriginals([f], at(MAX_ORIGINAL));
  assert.equal(ok?.suggestion?.original?.length, MAX_ORIGINAL);
  const [over] = await withOriginals([f], at(MAX_ORIGINAL + 1));
  assert.deepEqual(over, f);
});

test("withOriginals: a file that cannot be read leaves the finding as it is", async () => {
  const f = finding();
  assert.deepEqual(await withOriginals([f], source({})), [f]);
});

test("withOriginals: the input is not changed", async () => {
  const f = finding();
  const input = [f];
  const out = await withOriginals(input, source({ "src/a.ts": "1\n2\n3\n" }));
  assert.notEqual(out[0], f);
  assert.deepEqual(f.suggestion, { text: "s", code: "fixed" });
  assert.equal(input[0], f);
});
