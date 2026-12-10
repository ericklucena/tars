import assert from "node:assert/strict";
import { test } from "node:test";
import { readFrontMatter } from "./frontmatter.ts";

function ok(source: string) {
  const r = readFrontMatter(source);
  assert.equal(r.ok, true, JSON.stringify(r));
  if (!r.ok) throw new Error("unreachable");
  return r.fm;
}

function fail(source: string) {
  const r = readFrontMatter(source);
  assert.equal(r.ok, false);
  if (r.ok) throw new Error("unreachable");
  return r;
}

test("reads plain keys, booleans and quoted values", () => {
  const fm = ok("---\nname: a\nflag: true\noff: false\nq: \"x: y\"\ns: 'z'\n---\nbody\n");
  assert.deepEqual(Object.fromEntries(fm.values), {
    name: "a",
    flag: true,
    off: false,
    q: "x: y",
    s: "z",
  });
});

test("a colon not followed by a space stays in an unquoted value; ': ' needs quotes", () => {
  assert.equal(
    ok("---\ndescription: See https://x.example/a:b\n---\n").values.get("description"),
    "See https://x.example/a:b",
  );
  assert.equal(
    ok('---\ndescription: "Use for: things"\n---\n').values.get("description"),
    "Use for: things",
  );
});

test("a quoted true is a string", () => {
  assert.equal(ok('---\nflag: "true"\n---\n').values.get("flag"), "true");
});

test("empty values are empty strings", () => {
  assert.equal(ok("---\nname:\n---\n").values.get("name"), "");
});

test("records key lines and the body start", () => {
  const fm = ok("---\n# note\na: 1\n\nb: 2\n---\nbody");
  assert.equal(fm.lines.get("a"), 3);
  assert.equal(fm.lines.get("b"), 5);
  assert.equal(fm.bodyStart, 7);
});

test("handles CRLF", () => {
  assert.equal(ok("---\r\na: 1\r\n---\r\n").values.get("a"), "1");
});

test("rejects missing, late and unclosed front matter", () => {
  assert.equal(fail("body\n").line, 1);
  assert.equal(fail("\n---\na: 1\n---\n").line, 1);
  assert.match(fail("---\na: 1\n").message, /not closed/);
});

test("rejects nested, list and block values", () => {
  assert.match(fail("---\na:\n  b: 1\n---\n").message, /cannot read line: {3}b: 1/);
  assert.match(fail("---\n- x\n---\n").message, /cannot read line: - x/);
  assert.match(fail("---\ndescription: How it works: well\n---\n").message, /cannot read line/);
  assert.match(fail("---\ndescription: ends with:\n---\n").message, /cannot read line/);
  assert.match(fail("---\ndescription: a #comment\n---\n").message, /cannot read line/);
  assert.equal(fail("---\nok: 1\nl: [a, b]\n---\n").line, 3);
  assert.equal(fail("---\nd: |\n---\n").line, 2);
  assert.equal(fail('---\nq: "open\n---\n').line, 2);
});
