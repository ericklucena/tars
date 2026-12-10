import assert from "node:assert/strict";
import { test } from "node:test";
import { readYaml } from "./yaml.ts";

function ok(text: string) {
  const r = readYaml(text);
  assert.ok(r.ok, JSON.stringify(r));
  return r;
}

test("empty and comment-only text mean no settings", () => {
  assert.equal(ok("").value, undefined);
  assert.equal(ok("# nothing here\n").value, undefined);
});

test("a syntax error carries its line", () => {
  const r = readYaml("voice:\n  humor: [1\nreview: x\n");
  assert.ok(!r.ok);
  assert.ok(r.problems[0]?.message.startsWith("YAML: "));
  assert.ok((r.problems[0]?.line ?? 0) >= 2);
});

test("a duplicate key is a problem", () => {
  const r = readYaml("a: 1\na: 2\n");
  assert.ok(!r.ok);
  assert.equal(r.problems[0]?.line, 2);
});

test("two documents are refused", () => {
  const r = readYaml("a: 1\n---\nb: 2\n");
  assert.ok(!r.ok);
  assert.deepEqual(r.problems, [{ line: 2, message: "YAML: only one document allowed" }]);
});

test("lineOf finds a nested value, a list item and a key", () => {
  const r = ok("voice:\n  humor: 5\nreview:\n  ignore:\n    - a\n    - b\n");
  assert.equal(r.lineOf(["voice", "humor"]), 2);
  assert.equal(r.lineOf(["review", "ignore", 1]), 6);
  assert.equal(r.lineOf(["review", "ignore"], true), 4);
  assert.equal(r.lineOf(["missing", "key"]), 1);
});

test("YAML 1.2: yes stays a string", () => {
  assert.deepEqual(ok("a: yes\n").value, { a: "yes" });
});
