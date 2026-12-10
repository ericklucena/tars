import assert from "node:assert/strict";
import { test } from "node:test";
import { readMarkdown } from "./markdown.ts";

const targets = (source: string) => readMarkdown(source).links.map((l) => l.text);

test("reads inline links, titles, angle brackets and images", () => {
  assert.deepEqual(targets("[a](one.md)"), ["one.md"]);
  assert.deepEqual(targets('[a](two.md "Title")'), ["two.md"]);
  assert.deepEqual(targets("[a](<three four.md>)"), ["three four.md"]);
  assert.deepEqual(targets("![alt](pic.png)"), ["pic.png"]);
});

test("reads reference definitions", () => {
  assert.deepEqual(targets("[id]: other.md#part\n"), ["other.md#part"]);
});

test("reads two links on one line with their line number", () => {
  const { links } = readMarkdown("text\n[a](x.md) and [b](y.md)\n");
  assert.deepEqual(links, [
    { text: "x.md", line: 2 },
    { text: "y.md", line: 2 },
  ]);
});

test("skips fenced blocks of both kinds and keeps line numbers after them", () => {
  const source = "```\n[a](no.md)\n```\n~~~\n[b](no.md)\n~~~\n[c](yes.md)\n";
  assert.deepEqual(readMarkdown(source).links, [{ text: "yes.md", line: 7 }]);
});

test("a longer fence is not closed by a shorter one", () => {
  const source = "````\n```\n[a](no.md)\n```\n````\n[b](yes.md)\n";
  assert.deepEqual(targets(source), ["yes.md"]);
});

test("a fence inside an indented list item is still a fence", () => {
  assert.deepEqual(targets("- item\n    ```\n    [a](no.md)\n    ```\n"), []);
});

test("ignores links inside inline code but keeps a neighbouring link", () => {
  assert.deepEqual(targets("`[a](no.md)` and [b](yes.md)"), ["yes.md"]);
});

test("reads a link in a four-space indented list item", () => {
  assert.deepEqual(targets("- a\n    - [b](nested.md)\n"), ["nested.md"]);
});

test("reads headings level 1 to 6 and drops the closing hashes", () => {
  const { headings } = readMarkdown("# One\n###### Six ##\n## C#\n");
  assert.deepEqual(
    headings.map((h) => h.text),
    ["One", "Six", "C#"],
  );
});

test("does not read #nospace, seven hashes or headings inside a fence", () => {
  assert.deepEqual(readMarkdown("#nospace\n####### seven\n```\n# in fence\n```\n").headings, []);
});

test("collects code spans with their line, including double backticks", () => {
  const { codeSpans } = readMarkdown("a `one` b\n``two ` three``\n");
  assert.deepEqual(codeSpans, [
    { text: "one", line: 1 },
    { text: "two ` three", line: 2 },
  ]);
});

test("an empty document gives empty lists", () => {
  assert.deepEqual(readMarkdown(""), { links: [], headings: [], codeSpans: [] });
});
