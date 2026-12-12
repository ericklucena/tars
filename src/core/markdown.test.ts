import assert from "node:assert/strict";
import { test } from "node:test";
import { escapeText, fence, fenceLang } from "./markdown.ts";

test("fenceLang: the extension as written, lower-cased", () => {
  assert.equal(fenceLang("src/a/Repo.java"), "java");
  assert.equal(fenceLang("App.tsx"), "tsx");
  assert.equal(fenceLang("src/Main.KT"), "kt");
  assert.equal(fenceLang("x.d.ts"), "ts");
  assert.equal(fenceLang(".eslintrc.json"), "json");
  assert.equal(fenceLang("config.yml"), "yml");
});

test("fenceLang: no tag without a usable extension", () => {
  assert.equal(fenceLang("Dockerfile"), "");
  assert.equal(fenceLang(".gitignore"), "");
  assert.equal(fenceLang("dir.v2/Makefile"), "");
  assert.equal(fenceLang("a.c++"), "");
  assert.equal(fenceLang("trailing."), "");
  assert.equal(fenceLang(""), "");
});

test("fence: the tag is on the opening mark only, and the mark outgrows backtick runs", () => {
  assert.equal(fence("a\nb", "", "java"), "```java\na\nb\n```");
  assert.equal(fence("a"), "```\na\n```");
  assert.equal(fence("x ``` y", "", "ts"), "````ts\nx ``` y\n````");
  assert.equal(fence("a\n\nb", "  ", "ts"), "  ```ts\n  a\n\n  b\n  ```");
});

test("escapeText: inline Markdown characters get a backslash, the rest is untouched", () => {
  assert.equal(
    escapeText("a_b *c* [d] `e` <f> g|h ~i \\j"),
    "a\\_b \\*c\\* \\[d\\] \\`e\\` \\<f\\> g\\|h \\~i \\\\j",
  );
  assert.equal(escapeText("plain text, 1.2 (ok)"), "plain text, 1.2 (ok)");
});
