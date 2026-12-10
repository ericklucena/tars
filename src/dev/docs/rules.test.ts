import assert from "node:assert/strict";
import { test } from "node:test";
import { readMarkdown } from "./markdown.ts";
import {
  checkAgentIndex,
  checkLinks,
  type DocsFs,
  formatProblem,
  isPathLike,
  sortProblems,
} from "./rules.ts";

function memoryFs(files: Record<string, string>, folders: string[] = []): DocsFs {
  const all = new Set([...Object.keys(files), ...folders]);
  return {
    exists: (path) => path === "." || all.has(path),
    read: (path) => files[path],
    list: () => [],
  };
}

const fs = memoryFs(
  {
    "docs/a.md": "# Alpha\n\n## Where does it go?\n\n## A — B\n",
    "docs/b.md": "text",
    "docs/a b.md": "text",
    "src/x.ts": "",
  },
  ["docs", "docs/guidelines"],
);

const links = (file: string, source: string) => checkLinks(file, readMarkdown(source), fs);
const messages = (file: string, source: string) => links(file, source).map((p) => p.message);

test("accepts an existing file and an existing folder", () => {
  assert.deepEqual(messages("docs/b.md", "[a](a.md) [g](guidelines/)"), []);
});

test("reports a missing file with file and line", () => {
  assert.deepEqual(links("docs/b.md", "x\n[a](missing.md)"), [
    { file: "docs/b.md", line: 2, message: "link target not found: missing.md" },
  ]);
});

test("skips URLs, mailto and host-relative links", () => {
  assert.deepEqual(
    messages("docs/b.md", "[a](https://x.example/y) [b](mailto:a@b.c) [c](/abs/path)"),
    [],
  );
});

test("resolves percent-encoded targets", () => {
  assert.deepEqual(messages("docs/b.md", "[a](a%20b.md)"), []);
});

test("reports a link that leaves the repository", () => {
  assert.deepEqual(messages("AGENTS.md", "[a](../../outside.md)"), [
    "link leaves the repository: ../../outside.md",
  ]);
});

test("checks anchors in the same file and in another file", () => {
  assert.deepEqual(messages("docs/a.md", "# Alpha\n[a](#alpha) [b](#nope)"), [
    "anchor not found: #nope",
  ]);
  assert.deepEqual(messages("docs/b.md", "[a](a.md#where-does-it-go) [b](a.md#nope)"), [
    "anchor not found: a.md#nope",
  ]);
});

test("reports an anchor that exists in one slug style only", () => {
  assert.deepEqual(messages("docs/b.md", "[a](a.md#a--b) [b](a.md#a-b)"), [
    "anchor differs between GitHub and GitLab: a.md#a--b",
    "anchor differs between GitHub and GitLab: a.md#a-b",
  ]);
});

test("ignores anchors on files that are not Markdown", () => {
  assert.deepEqual(messages("docs/b.md", "[a](../src/x.ts#L3)"), []);
});

test("isPathLike accepts paths and rejects commands", () => {
  for (const yes of ["src/core/", "package.json", ".gitattributes", "docs/*.md"]) {
    assert.equal(isPathLike(yes), true, yes);
  }
  for (const no of ["/next-step", "npm run build", "node:test", "", "word"]) {
    assert.equal(isPathLike(no), false, no);
  }
});

const index = (source: string, folders: string[] = []) =>
  checkAgentIndex("docs/agent-index.md", readMarkdown(source), fs, folders).map(formatProblem);

test("agent index: existing and missing paths", () => {
  assert.deepEqual(index("`src/x.ts` and `src/gone.ts`"), [
    "docs/agent-index.md:1: path not found: src/gone.ts",
  ]);
});

test("agent index: a glob checks the folder before the first star", () => {
  assert.deepEqual(index("`docs/*.md`"), []);
  assert.deepEqual(index("`nowhere/*.md`"), [
    "docs/agent-index.md:1: path not found: nowhere/*.md",
  ]);
});

test("agent index: command-like spans are not paths", () => {
  assert.deepEqual(index("`/next-step` `npm run build`"), []);
});

test("agent index: every top-level folder must be covered", () => {
  assert.deepEqual(index("`src/x.ts`", ["src", "docs"]), [
    "docs/agent-index.md:1: top-level folder not in the agent index: docs/",
  ]);
});

test("sorts problems by file, then line, and formats them", () => {
  const sorted = sortProblems([
    { file: "b.md", line: 1, message: "m" },
    { file: "a.md", line: 9, message: "m" },
    { file: "a.md", line: 2, message: "m" },
  ]);
  assert.deepEqual(sorted.map(formatProblem), ["a.md:2: m", "a.md:9: m", "b.md:1: m"]);
});
