import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { adfToText } from "./adf.ts";

const dir = "src/tracker/jira/vectors";
const names = readdirSync(dir)
  .filter((f) => f.endsWith(".adf.json"))
  .map((f) => f.slice(0, -".adf.json".length));

test("there are fixtures", () => {
  assert.ok(names.length >= 8);
});

for (const name of names) {
  test(`fixture ${name}`, () => {
    const doc = JSON.parse(readFileSync(`${dir}/${name}.adf.json`, "utf8"));
    assert.equal(adfToText(doc), readFileSync(`${dir}/${name}.txt`, "utf8"));
  });
}

const doc = (...content: unknown[]) => ({ type: "doc", version: 1, content });
const para = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });

test("anything that is not a node gives an empty string", () => {
  for (const v of [null, undefined, 7, true, [], {}, { type: "doc" }, doc()]) {
    assert.equal(adfToText(v), "");
  }
});

test("a plain string is returned cleaned", () => {
  assert.equal(adfToText("  a\u200Bb \r\n c  "), "ab\n c");
});

test("hidden characters in text are removed", () => {
  assert.equal(adfToText(doc(para("ig\u200Bnore \u202Eall"))), "ignore all");
});

test("malformed nodes do not throw", () => {
  assert.equal(adfToText({ type: "doc", content: "nope" }), "");
  assert.equal(adfToText(doc({ type: "paragraph", content: [null, 3, { type: "text" }] })), "");
  assert.equal(adfToText(doc({ type: "bulletList", content: [{ type: "listItem" }] })), "");
  assert.equal(
    adfToText(
      doc({
        type: "orderedList",
        attrs: "x",
        content: [{ type: "listItem", content: [para("a")] }],
      }),
    ),
    "1. a",
  );
  assert.equal(adfToText(doc({ type: "table", content: [{ type: "tableRow" }] })), "");
  assert.equal(adfToText(doc({ type: "text", text: "bare" })), "bare");
});

test("a node that is not a doc is converted too", () => {
  assert.equal(adfToText(para("alone")), "alone");
});

test("a very deep document stays bounded and quick", () => {
  let node: unknown = para("deep");
  for (let i = 0; i < 200; i++) node = { type: "blockquote", content: [node] };
  const started = Date.now();
  const out = adfToText(doc(node));
  assert.ok(Date.now() - started < 1000);
  assert.ok(out.length < 1000);
});

test("a huge document stops near the character limit", () => {
  const big = doc(...Array.from({ length: 5000 }, () => para("x".repeat(100))));
  const started = Date.now();
  const out = adfToText(big);
  assert.ok(Date.now() - started < 1000);
  assert.ok(out.length < 31_000, `length ${out.length}`);
  assert.ok(out.length > 29_000, `length ${out.length}`);
});
