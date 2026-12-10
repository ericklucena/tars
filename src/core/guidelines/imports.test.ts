import assert from "node:assert/strict";
import { test } from "node:test";
import { findImports, readPathsFrontMatter } from "./imports.ts";

test("a bare import and an inline one", () => {
  assert.deepEqual(findImports("@AGENTS.md\n"), ["AGENTS.md"]);
  assert.deepEqual(findImports("See @docs/a.md for the rules, and @b.md."), ["docs/a.md", "b.md"]);
});

test("code spans and fenced blocks are ignored", () => {
  assert.deepEqual(findImports("Use `@AGENTS.md` literally."), []);
  assert.deepEqual(findImports("```\n@AGENTS.md\n```\n"), []);
  assert.deepEqual(findImports("~~~md\n@AGENTS.md\n~~~\n@real.md"), ["real.md"]);
});

test("e-mail addresses and annotations are not imports", () => {
  assert.deepEqual(findImports("mail me@example.com, use @Override and @param"), []);
});

test("an escaped space stays in the path; repeats collapse", () => {
  assert.deepEqual(findImports("@Design\\ Docs/api.md @a.md @a.md"), [
    "Design Docs/api.md",
    "a.md",
  ]);
});

test("front matter paths: list, comma-separated string, absent, not YAML", () => {
  assert.deepEqual(
    readPathsFrontMatter('---\npaths:\n  - "src/**/*.ts"\n  - lib/*.ts\n---\nbody'),
    ["src/**/*.ts", "lib/*.ts"],
  );
  assert.deepEqual(readPathsFrontMatter("---\npaths: src/a/**, src/b/**\n---\n"), [
    "src/a/**",
    "src/b/**",
  ]);
  assert.equal(readPathsFrontMatter("---\ntitle: x\n---\n"), undefined);
  assert.equal(readPathsFrontMatter("no front matter"), undefined);
  assert.equal(readPathsFrontMatter("---\n: [unclosed\n---\n"), undefined);
});
