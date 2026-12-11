import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChangedFile } from "../target/resolve.ts";
import { CHUNK_LINES, MAX_FILE_LINES, reviewScope } from "./scope.ts";

const file = (path: string, lines = 10, over: Partial<ChangedFile> = {}): ChangedFile => ({
  path,
  status: "modified",
  additions: lines,
  deletions: 0,
  binary: false,
  ...over,
});

const DEFAULTS = ["**/generated/**", "**/*.lock", "**/dist/**"];

test("the limits", () => {
  assert.equal(CHUNK_LINES, 800);
  assert.equal(MAX_FILE_LINES, 2000);
});

test("ignored: the first glob that matches is named", () => {
  const s = reviewScope([file("a/generated/x.ts"), file("yarn.lock"), file("src/a.ts")], DEFAULTS);
  assert.deepEqual(s.notReviewed, [
    { path: "a/generated/x.ts", reason: "ignored", detail: "**/generated/**" },
    { path: "yarn.lock", reason: "ignored", detail: "**/*.lock" },
  ]);
  assert.deepEqual(s.chunks, [{ files: ["src/a.ts"], lines: 10 }]);
  const both = reviewScope([file("dist/x.lock")], ["**/dist/**", "**/*.lock"]);
  assert.equal(both.notReviewed[0]?.detail, "**/dist/**");
});

test("binary has no detail", () => {
  const s = reviewScope([file("logo.png", 0, { binary: true })], []);
  assert.deepEqual(s.notReviewed, [{ path: "logo.png", reason: "binary" }]);
  assert.deepEqual(s.chunks, []);
});

test("too-large: exactly 2000 changed lines is reviewed, 2001 is not", () => {
  const ok = reviewScope([file("a.ts", 1500, { deletions: 500 })], []);
  assert.deepEqual(ok.notReviewed, []);
  assert.deepEqual(ok.chunks, [{ files: ["a.ts"], lines: 2000 }]);
  const big = reviewScope([file("a.ts", 1500, { deletions: 501 })], []);
  assert.deepEqual(big.notReviewed, [
    { path: "a.ts", reason: "too-large", detail: "2001 changed lines; the limit is 2000" },
  ]);
  assert.deepEqual(big.chunks, []);
});

test("ignore wins over binary and too-large; binary wins over too-large", () => {
  const s = reviewScope(
    [
      file("a.lock", 5000),
      file("b.lock", 0, { binary: true }),
      file("c.bin", 5000, { binary: true }),
    ],
    ["**/*.lock"],
  );
  assert.deepEqual(
    s.notReviewed.map((n) => [n.path, n.reason]),
    [
      ["a.lock", "ignored"],
      ["b.lock", "ignored"],
      ["c.bin", "binary"],
    ],
  );
});

test("review.ignore: [] leaves nothing out for being ignored", () => {
  const s = reviewScope([file("yarn.lock"), file("a/generated/x.ts")], []);
  assert.deepEqual(s.notReviewed, []);
  assert.deepEqual(s.chunks, [{ files: ["a/generated/x.ts", "yarn.lock"], lines: 20 }]);
});

test("a chunk holds exactly 800 lines and a new one starts at 801", () => {
  const exact = reviewScope([file("a.ts", 400), file("b.ts", 400)], []);
  assert.deepEqual(exact.chunks, [{ files: ["a.ts", "b.ts"], lines: 800 }]);
  const over = reviewScope([file("a.ts", 400), file("b.ts", 401)], []);
  assert.deepEqual(over.chunks, [
    { files: ["a.ts"], lines: 400 },
    { files: ["b.ts"], lines: 401 },
  ]);
});

test("a file over 800 gets a chunk of its own, between others", () => {
  const s = reviewScope(
    [file("a.ts", 100), file("b.ts", 1200), file("c.ts", 100), file("d.ts", 100)],
    [],
  );
  assert.deepEqual(s.chunks, [
    { files: ["a.ts"], lines: 100 },
    { files: ["b.ts"], lines: 1200 },
    { files: ["c.ts", "d.ts"], lines: 200 },
  ]);
});

test("files with 0 changed lines join a chunk and count 0", () => {
  const s = reviewScope(
    [file("a.ts", 0, { status: "renamed", oldPath: "z.ts" }), file("b.ts", 5)],
    [],
  );
  assert.deepEqual(s.chunks, [{ files: ["a.ts", "b.ts"], lines: 5 }]);
  assert.deepEqual(reviewScope([file("a.ts", 0)], []).chunks, [{ files: ["a.ts"], lines: 0 }]);
});

test("no files, and every file left out, give no chunks", () => {
  assert.deepEqual(reviewScope([], DEFAULTS), { chunks: [], notReviewed: [] });
  const s = reviewScope([file("yarn.lock"), file("p.png", 0, { binary: true })], DEFAULTS);
  assert.deepEqual(s.chunks, []);
  assert.equal(s.notReviewed.length, 2);
});

test("output is in path order whatever the input order, and the input is not changed", () => {
  const input = [file("src/b.ts"), file("yarn.lock"), file("src/a.ts"), file("a.lock")];
  const copy = input.map((f) => f.path);
  const s = reviewScope(input, DEFAULTS);
  assert.deepEqual(s.chunks[0]?.files, ["src/a.ts", "src/b.ts"]);
  assert.deepEqual(
    s.notReviewed.map((n) => n.path),
    ["a.lock", "yarn.lock"],
  );
  assert.deepEqual(
    input.map((f) => f.path),
    copy,
  );
});

test("a folder's files stay together: path order, not size order", () => {
  const s = reviewScope(
    [file("web/a.ts", 500), file("api/x.ts", 400), file("api/y.ts", 300), file("web/b.ts", 100)],
    [],
  );
  assert.deepEqual(s.chunks, [
    { files: ["api/x.ts", "api/y.ts"], lines: 700 },
    { files: ["web/a.ts", "web/b.ts"], lines: 600 },
  ]);
});
