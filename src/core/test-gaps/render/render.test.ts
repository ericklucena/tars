import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import type { TestGaps } from "../types.ts";
import { CHAT_GAPS, CHAT_WARNINGS, renderTestGapsChat } from "./chat.ts";
import { renderTestGapsMarkdown } from "./markdown.ts";
import { countsText, leadText } from "./words.ts";

const VECTORS = ["full", "empty", "worst"];
const POINTER = ".tars/test-gaps/2026-12-12T10-00-00-x.md";

function vector(name: string): TestGaps {
  return JSON.parse(readFileSync(`src/core/test-gaps/vectors/${name}.json`, "utf8")) as TestGaps;
}

/** Compares with the saved file; TARS_UPDATE_EXPECTED=1 rewrites it. A missing file fails. */
function expected(name: string, actual: string): void {
  const path = `src/core/test-gaps/render/expected/${name}`;
  if (process.env.TARS_UPDATE_EXPECTED === "1") writeFileSync(path, actual);
  assert.ok(existsSync(path), `${path} is missing; run with TARS_UPDATE_EXPECTED=1`);
  assert.equal(actual, readFileSync(path, "utf8"), path);
}

const headings = (md: string, mark = "## "): string[] =>
  md
    .split("\n")
    .filter((l) => l.startsWith(mark))
    .map((l) => l.slice(mark.length));

for (const name of VECTORS) {
  test(`snapshot: ${name}, chat and Markdown`, () => {
    expected(`${name}.chat.md`, renderTestGapsChat(vector(name), POINTER));
    expected(`${name}.md`, renderTestGapsMarkdown(vector(name)));
  });

  test(`${name}: the chat block is at most 24 lines and nothing says N/A`, () => {
    const chat = renderTestGapsChat(vector(name), POINTER);
    assert.ok(chat.trimEnd().split("\n").length <= 24, chat);
    assert.ok(chat.endsWith("\n") && !chat.endsWith("\n\n"));
    assert.ok(!/N\/A/.test(chat) && !/N\/A/.test(renderTestGapsMarkdown(vector(name))));
  });
}

test("counts text: risk order, zeros left out, no gaps for none", () => {
  assert.equal(countsText({ high: 2, medium: 0, low: 1 }), "high 2 · low 1");
  assert.equal(countsText({ high: 0, medium: 0, low: 0 }), "no gaps");
  assert.equal(leadText({ high: 0, medium: 1, low: 0 }), "Test gaps: medium 1.");
  assert.equal(leadText({ high: 0, medium: 0, low: 0 }), "No test gaps found.");
});

test("empty: no list, no Gaps section, the working tree in the title", () => {
  const chat = renderTestGapsChat(vector("empty"), POINTER).split("\n");
  assert.ok(chat[0]?.startsWith("**No test gaps found.**"));
  assert.ok(!chat.some((l) => l.startsWith("- ")));
  const md = renderTestGapsMarkdown(vector("empty"));
  assert.ok(md.startsWith("# Test gaps in the working tree\n"));
  assert.ok(!headings(md).includes("Gaps"));
  assert.ok(md.includes("| Gaps | no gaps |"));
});

test("full: the chat lines", () => {
  const chat = renderTestGapsChat(vector("full"), POINTER).split("\n");
  assert.equal(
    chat[0],
    "**Test gaps: high 1 · medium 1 · low 1.** Expired coupons and refund rounding have no tests.",
  );
  assert.equal(chat[1], "branch `feature/ABC-123-login` against `origin/main` · 5 files, +25 -5");
  const gaps = chat.filter((l) => l.startsWith("- "));
  assert.equal(gaps.length, 3);
  assert.ok(gaps[0]?.endsWith("· 2 tests"));
  assert.ok(gaps[1]?.includes("(not changed)") && gaps[1].endsWith("· 1 test"));
  assert.ok(!gaps[0]?.includes("(not changed)") && !gaps[2]?.includes("(not changed)"));
  assert.ok(chat.includes("Not examined: 2 files (ignored 1, binary 1)."));
  assert.equal(chat.at(-2), `Full report: \`${POINTER}\``);
});

test("full: Markdown sections, fences and the existing-tests lines", () => {
  const md = renderTestGapsMarkdown(vector("full"));
  assert.deepEqual(headings(md), ["Gaps", "Not examined", "Warnings", "Sources"]);
  assert.deepEqual(
    headings(md, "### ").map((h) => h.split(" · ")[0]),
    ["G1", "G2", "G3", "Project", "Stack", "Baseline"],
  );
  assert.equal(md.split("not changed by this target").length - 1, 1);
  assert.equal(md.split("**Existing tests:** none found that reach this code.").length - 1, 1);
  assert.ok(md.includes("```java\n") && md.includes("```tsx\n"));
  assert.ok(md.includes("#### 1. `rejectsExpiredCoupon`"));
});

test("worst: the chat cap, the rest counted, warnings capped", () => {
  const chat = renderTestGapsChat(vector("worst"), POINTER).split("\n");
  assert.equal(chat.filter((l) => l.startsWith("- **")).length, CHAT_GAPS);
  assert.ok(chat.includes("- … 5 more (low 5) in the full report"));
  assert.equal(chat.filter((l) => l.startsWith("Warning: ")).length, CHAT_WARNINGS);
  assert.ok(chat.includes("… 4 more warnings in the full report"));
});

test("worst: a backtick path and a pipe cannot break the Markdown", () => {
  const md = renderTestGapsMarkdown(vector("worst"));
  assert.ok(md.includes("``src/we`ird|dir/File1.java:1-2``"));
  assert.ok(md.includes("| `a\\|b.lock` | ignored | `**/*.lock` |"));
  assert.ok(md.includes("````"));
});
