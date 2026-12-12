import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { cell, code, fence } from "../../markdown.ts";
import type { Counts, Finding, NotReviewed, Review } from "../types.ts";
import { CHAT_FINDINGS, renderChat } from "./chat.ts";
import { renderMarkdown } from "./markdown.ts";
import {
  countsText,
  locationText,
  notReviewedText,
  statsText,
  targetText,
  verdict,
} from "./words.ts";

const VECTORS = ["standard", "full", "quick-empty", "related", "suggestion"];
const POINTER = ".tars/reviews/2026-12-10T14-30-05-x.md";

function vector(name: string): Review {
  return JSON.parse(readFileSync(`src/core/review/vectors/${name}.json`, "utf8")) as Review;
}

/** Compares with the saved file; TARS_UPDATE_EXPECTED=1 rewrites it. A missing file fails. */
function expected(name: string, actual: string): void {
  const path = `src/core/review/render/expected/${name}`;
  if (process.env.TARS_UPDATE_EXPECTED === "1") writeFileSync(path, actual);
  assert.ok(existsSync(path), `${path} is missing; run with TARS_UPDATE_EXPECTED=1`);
  assert.equal(actual, readFileSync(path, "utf8"), path);
}

for (const name of VECTORS) {
  test(`snapshot: ${name}, chat and Markdown`, () => {
    expected(`${name}.chat.md`, renderChat(vector(name), POINTER));
    expected(`${name}.md`, renderMarkdown(vector(name)));
  });
}

const zero: Counts = { blocker: 0, major: 0, minor: 0, nit: 0 };

test("verdict: the four cases", () => {
  assert.equal(verdict({ ...zero, blocker: 1, major: 2 }), "Do not merge.");
  assert.equal(verdict({ ...zero, major: 1, nit: 4 }), "Fix before merging.");
  assert.equal(verdict({ ...zero, minor: 1 }), "Nothing blocks merging.");
  assert.equal(verdict(zero), "No findings.");
});

test("counts text: zeros skipped, none says so", () => {
  assert.equal(countsText({ ...zero, blocker: 1, minor: 2 }), "blocker 1 · minor 2");
  assert.equal(countsText(zero), "no findings");
});

test("target text: worktree, branch, range with a base, single commit", () => {
  const t = vector("standard").target;
  assert.equal(targetText(t), "branch `feature/ABC-123-login` against `origin/main`");
  assert.equal(targetText(vector("quick-empty").target), "the working tree");
  assert.equal(targetText(vector("full").target), "range `v1.0..v1.1`");
  const commit = { ...vector("full").target, refs: { ...vector("full").target.refs, base: null } };
  assert.equal(targetText(commit), "commit `v1.1`");
  assert.equal(statsText(vector("quick-empty").target), "1 file, +1 -1");
  assert.equal(statsText(t), "3 files, +72 -7");
});

test("location: one line, range, old side, whole file, a backtick in the path", () => {
  assert.equal(locationText({ file: "a.ts", startLine: 4, endLine: 4, side: "new" }), "`a.ts:4`");
  assert.equal(locationText({ file: "a.ts", startLine: 4, endLine: 9, side: "new" }), "`a.ts:4-9`");
  assert.equal(
    locationText({ file: "a.ts", startLine: 4, endLine: 9, side: "old" }),
    "`a.ts:4-9` (old)",
  );
  assert.equal(locationText({ file: "a.ts" }), "`a.ts`");
  assert.equal(locationText({ file: "a`b.ts" }), "``a`b.ts``");
});

test("not reviewed text counts by reason", () => {
  const list: NotReviewed[] = [
    { path: "a", reason: "ignored" },
    { path: "b", reason: "ignored" },
    { path: "c", reason: "binary" },
  ];
  assert.equal(notReviewedText(list), "3 files (ignored 2, binary 1)");
  assert.equal(notReviewedText(list.slice(2)), "1 file (binary 1)");
});

test("markdown helpers: fences grow, cells escape", () => {
  assert.equal(fence("a\nb"), "```\na\nb\n```");
  assert.equal(fence("```\nx\n```"), "````\n```\nx\n```\n````");
  assert.equal(fence("a\n\nb", "  "), "  ```\n  a\n\n  b\n  ```");
  assert.equal(cell("a|b"), "a\\|b");
  assert.equal(code("`x`"), "`` `x` ``");
});

function many(n: number): Finding[] {
  const base = vector("standard").findings[1] as Finding;
  const severities = ["major", "minor", "minor", "nit"] as const;
  return Array.from({ length: n }, (_, i) => ({
    ...base,
    id: `F${i + 1}`,
    severity: severities[i % 4] as Finding["severity"],
  }));
}

test("chat: more than ten findings are counted, not listed", () => {
  const review = { ...vector("standard"), findings: many(25) };
  const lines = renderChat(review, POINTER).split("\n");
  assert.equal(lines.filter((l) => l.startsWith("- **")).length, CHAT_FINDINGS);
  assert.ok(lines.includes("- … 15 more (major 4 · minor 7 · nit 4) in the full review"));
});

test("chat: the worst case fits on one screen (24 lines)", () => {
  const review: Review = {
    ...vector("standard"),
    findings: many(25),
    coverage: {
      notReviewed: [
        { path: "a", reason: "ignored" },
        { path: "b", reason: "binary" },
        { path: "c", reason: "too-large" },
        { path: "d", reason: "not-reached" },
      ],
    },
    ticketAlignment: { status: "skipped", reason: "no ticket reader is available" },
    warnings: ["w1", "w2", "w3", "w4", "w5", "w6"],
  };
  const out = renderChat(review, POINTER);
  assert.ok(out.endsWith("\n") && !out.endsWith("\n\n"));
  assert.ok(out.trimEnd().split("\n").length <= 24, out);
  assert.ok(out.includes("… 3 more warnings in the full review"));
});

test("chat: no findings, a quick review, points at the file it is given", () => {
  const out = renderChat(vector("quick-empty"), ".tars/reviews/x.json");
  assert.ok(out.startsWith("**No findings.** No blockers or majors.\n"));
  assert.ok(!out.includes("- **") && !out.includes("Verification"));
  assert.ok(out.endsWith("Full review: `.tars/reviews/x.json`\n"));
});

test("markdown: sections are left out when they do not apply", () => {
  const out = renderMarkdown(vector("quick-empty"));
  for (const heading of ["## Findings", "## Not reviewed", "## Warnings", "Ticket alignment"]) {
    assert.ok(!out.includes(heading), heading);
  }
  assert.ok(out.includes("| Verification | not run |"));
  assert.ok(out.includes("Stacks: none"));
  const full = renderMarkdown(vector("full"));
  for (const heading of ["## Findings", "## Not reviewed", "## Warnings"]) {
    assert.ok(full.includes(heading), heading);
  }
  assert.ok(full.includes("| Ticket alignment | skipped: no ticket reader is available |"));
});

test("markdown: the rule text is quoted only for a project rule, related places listed", () => {
  const full = renderMarkdown(vector("full"));
  assert.equal(full.split("\n").filter((l) => l.startsWith("> ")).length, 1);
  const related = renderMarkdown(vector("related"));
  assert.ok(related.includes("**Related:**"));
  assert.ok(!renderMarkdown(vector("standard")).includes("**Related:**"));
});

test("markdown: evidence with a fence gets a longer one, table cells escape |", () => {
  const review = vector("full");
  const f = review.findings[0] as Finding;
  review.findings[0] = { ...f, evidence: "x\n```\ny" };
  review.coverage.notReviewed[0] = { path: "a|b.lock", reason: "ignored", detail: "x|y" };
  const out = renderMarkdown(review);
  assert.ok(out.includes("````ts\nx\n```\ny\n````")); // the tag is the file's extension
  assert.ok(out.includes("| `a\\|b.lock` | ignored | `x\\|y` |"));
  assert.ok(renderMarkdown(vector("full")).includes("| `yarn.lock` | ignored | `**/*.lock` |"));
  assert.ok(renderMarkdown(vector("full")).includes("| too-large | 9000 lines |"));
});

test("neither renderer adds humor words", () => {
  for (const name of VECTORS) {
    assert.ok(!/humor/i.test(renderChat(vector(name), POINTER) + renderMarkdown(vector(name))));
  }
});
