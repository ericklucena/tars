import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { cell, code, fence } from "../../markdown.ts";
import type { Counts, Finding, NotReviewed, Review } from "../types.ts";
import { CHAT_FINDINGS, renderChat } from "./chat.ts";
import { renderHtml } from "./html.ts";
import { renderMarkdown } from "./markdown.ts";
import {
  countsText,
  locationText,
  notReviewedText,
  statsText,
  targetText,
  verdict,
} from "./words.ts";

const VECTORS = ["standard", "full", "quick-empty", "related", "suggestion", "ticket-checked"];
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
  test(`snapshot: ${name}, chat, Markdown and HTML`, () => {
    expected(`${name}.chat.md`, renderChat(vector(name), POINTER));
    expected(`${name}.md`, renderMarkdown(vector(name)));
    expected(`${name}.html`, renderHtml(vector(name)));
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
    assert.ok(
      !/humor/i.test(
        renderChat(vector(name), POINTER) + renderMarkdown(vector(name)) + renderHtml(vector(name)),
      ),
    );
  }
});

const URL_ = "file:///p/.tars/reviews/2026-12-10T14-30-05-x.html";

test("chat: the html line is last, and the worst case still fits on one screen", () => {
  const review: Review = {
    ...vector("standard"),
    findings: many(25),
    coverage: { notReviewed: [{ path: "a", reason: "ignored" }] },
    ticketAlignment: { status: "skipped", reason: "no ticket reader is available" },
    warnings: ["w1", "w2", "w3", "w4", "w5", "w6"],
  };
  const out = renderChat(review, POINTER, URL_);
  assert.ok(out.endsWith(`Open in a browser: <${URL_}>\n`));
  assert.ok(out.trimEnd().split("\n").length <= 24, out);
  assert.ok(!renderChat(review, POINTER).includes("Open in a browser"));
});

test("html: self-contained, with a content security policy", () => {
  for (const name of VECTORS) {
    const out = renderHtml(vector(name));
    assert.ok(out.startsWith("<!DOCTYPE html>"));
    assert.ok(out.includes(`content="default-src 'none'; style-src 'unsafe-inline'"`));
    for (const bad of ["<script", " src=", 'href="http', "@import", "url("]) {
      assert.ok(!out.includes(bad), `${name}: ${bad}`);
    }
  }
});

test("html: model text and paths are escaped everywhere", () => {
  const review = vector("full");
  const x = "<script>alert(1)</script>";
  const f = review.findings[0] as Finding;
  review.summary.headline = x;
  review.warnings = [x];
  review.coverage.notReviewed[0] = { path: x, reason: "binary", detail: x };
  review.findings[0] = {
    ...f,
    title: x,
    detail: x,
    evidence: x,
    location: { ...f.location, file: x },
    suggestion: { text: x, code: x, original: x },
  };
  assert.ok(!renderHtml(review).includes("<script"));
});

test("html: sections are left out when they do not apply", () => {
  const empty = renderHtml(vector("quick-empty"));
  for (const heading of [
    "<h2>Findings</h2>",
    "<h2>Not reviewed</h2>",
    "<h2>Warnings</h2>",
    "Ticket alignment",
  ]) {
    assert.ok(!empty.includes(heading), heading);
  }
  assert.ok(empty.includes("not run"));
  const full = renderHtml(vector("full"));
  for (const heading of [
    "<h2>Findings</h2>",
    "<h2>Not reviewed</h2>",
    "<h2>Warnings</h2>",
    "Ticket alignment",
  ]) {
    assert.ok(full.includes(heading), heading);
  }
});

test("html: rule text for a project rule only, related places, before and after", () => {
  assert.equal(renderHtml(vector("full")).split("<blockquote>").length - 1, 1);
  assert.ok(!renderHtml(vector("standard")).includes("<blockquote>"));
  assert.ok(renderHtml(vector("related")).includes("<strong>Related:</strong>"));
  const suggestion = renderHtml(vector("suggestion"));
  assert.ok(suggestion.includes("<p>Before:</p>") && suggestion.includes("<p>After:</p>"));
  // F2 has code but no original: one Before/After pair in the whole review.
  assert.equal(suggestion.split("<p>Before:</p>").length - 1, 1);
});

test("html: language class from the file, index links match the sections", () => {
  const out = renderHtml(vector("standard"));
  assert.ok(out.includes('<code class="language-java">'));
  const review = vector("standard");
  const f = review.findings[0] as Finding;
  review.findings[0] = { ...f, location: { file: "Dockerfile" } };
  assert.ok(renderHtml(review).includes("<pre><code>"));
  for (const id of review.findings.map((x) => x.id)) {
    assert.ok(out.includes(`href="#${id}"`) && out.includes(`id="${id}"`), id);
  }
});

test("html: the same review gives the same bytes", () => {
  assert.equal(renderHtml(vector("full")), renderHtml(vector("full")));
});

type Checked = Extract<Review["ticketAlignment"], { status: "checked" }>;
const ticketChecked = (over: Partial<Checked> = {}): Checked => ({
  ...(vector("ticket-checked").ticketAlignment as Checked),
  ...over,
});
const withAlignment = (ticketAlignment: Review["ticketAlignment"]): Review => ({
  ...vector("ticket-checked"),
  ticketAlignment,
});
const oneMismatch = (vector("ticket-checked").ticketAlignment as Checked).mismatches.slice(0, 1);

test("ticket alignment: the chat line says no mismatches, one mismatch and several", () => {
  const line = (a: Review["ticketAlignment"]) =>
    renderChat(withAlignment(a), POINTER)
      .split("\n")
      .find((l) => l.startsWith("Ticket "));
  assert.equal(
    line(ticketChecked({ mismatches: [] })),
    "Ticket ABC-123: no mismatches against 4 criteria.",
  );
  assert.equal(
    line(ticketChecked({ mismatches: oneMismatch, compared: ["only"] })),
    "Ticket ABC-123: 1 mismatch against 1 criterion, listed in the full review.",
  );
  assert.equal(
    line(ticketChecked()),
    "Ticket ABC-123: 3 mismatches against 4 criteria, listed in the full review.",
  );
});

test("ticket alignment: the Markdown and HTML say so when nothing differs", () => {
  const review = withAlignment(ticketChecked({ mismatches: [] }));
  const md = renderMarkdown(review);
  assert.ok(
    md.includes("| Ticket alignment | checked against ABC-123: no mismatches, 4 criteria |"),
  );
  assert.ok(md.includes("No mismatches found.\n"));
  assert.ok(!md.includes("### M1"));
  const html = renderHtml(review);
  assert.ok(html.includes("<p>No mismatches found.</p>"));
  assert.ok(!html.includes('id="M1"'));
});

test("ticket alignment: a ticket without a link has a plain key", () => {
  const a = ticketChecked();
  const review = withAlignment({ ...a, ticket: { ...a.ticket, url: null } });
  assert.ok(renderMarkdown(review).includes("**ABC-123** Add discount code at checkout\n"));
  assert.ok(!renderHtml(review).includes("<code>https://"));
});

test("ticket alignment: the page shows the ticket address as text and links nowhere", () => {
  const html = renderHtml(withAlignment(ticketChecked()));
  assert.ok(html.includes("<code>https://example.invalid/browse/ABC-123</code>"));
  assert.ok(!/href="https?:/.test(html));
});

test("ticket alignment: ticket text is escaped in chat, Markdown and HTML", () => {
  const hostile = "<script>x()</script> `code` *bold* [l](http://evil.example) | pipe";
  const a = ticketChecked();
  const review = withAlignment({
    ...a,
    ticket: { key: "A_B-1", url: "https://example.invalid/b?x=(1)&y=<2>", summary: hostile },
    compared: [hostile, "two"],
    mismatches: [{ ...(a.mismatches[0] as Checked["mismatches"][number]), criterion: hostile }],
  });
  const html = renderHtml(review);
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;x()&lt;/script&gt;"));
  const md = renderMarkdown(review);
  assert.ok(
    md.includes(
      "\\<script\\>x()\\</script\\> \\`code\\` \\*bold\\* \\[l\\](http://evil.example) \\| pipe",
    ),
  );
  assert.ok(md.includes("**[A\\_B-1](https://example.invalid/b?x=%281%29&y=%3C2%3E)**"));
  assert.ok(renderChat(review, POINTER).includes("Ticket A\\_B-1: 1 mismatch against 2 criteria"));
  const row = md.split("\n").find((l) => l.startsWith("| Ticket alignment |")) as string;
  assert.ok(row.endsWith("|") && !row.includes("A_B"), row);
});

test("ticket alignment: the chat worst case with a checked review still fits on one screen", () => {
  const review: Review = {
    ...vector("ticket-checked"),
    findings: many(25),
    coverage: {
      notReviewed: [
        { path: "a", reason: "ignored" },
        { path: "b", reason: "binary" },
        { path: "c", reason: "too-large" },
        { path: "d", reason: "not-reached" },
      ],
    },
    warnings: ["w1", "w2", "w3", "w4", "w5", "w6"],
  };
  const out = renderChat(review, POINTER, URL_);
  assert.ok(out.trimEnd().split("\n").length <= 24, out);
  assert.ok(out.includes("Ticket ABC-123: 3 mismatches"));
});

test("ticket alignment: skipped and not-run reviews are unchanged", () => {
  for (const name of ["standard", "quick-empty"]) {
    const md = renderMarkdown(vector(name));
    assert.ok(!md.includes("## Ticket alignment"), name);
    assert.ok(!renderChat(vector(name), POINTER).includes("Ticket "), name);
  }
  assert.ok(
    renderChat(vector("full"), POINTER).includes("Ticket alignment skipped: no ticket reader"),
  );
});

test("ticket alignment: a reason that ends with a full stop is not given a second one", () => {
  const skipped = (reason: string) =>
    renderChat(withAlignment({ status: "skipped", reason }), POINTER)
      .split("\n")
      .find((l) => l.startsWith("Ticket alignment skipped"));
  assert.equal(
    skipped("Tickets are not read: no Jira credentials."),
    "Ticket alignment skipped: Tickets are not read: no Jira credentials.",
  );
  assert.equal(
    skipped("no ticket reader is available"),
    "Ticket alignment skipped: no ticket reader is available.",
  );
});

test("ticket alignment: a title-only comparison says so, without repeating the title as a list", () => {
  const a = ticketChecked();
  const review = withAlignment({ ...a, compared: [a.ticket.summary], mismatches: [] });
  const md = renderMarkdown(review);
  assert.ok(md.includes("Compared with the ticket's title only.\n"));
  assert.ok(!md.includes("Compared with:"));
  assert.equal(md.split(a.ticket.summary).length - 1, 1);
  const html = renderHtml(review);
  assert.ok(
    html.includes("<p>Compared with the ticket&#39;s title only.</p>") ||
      html.includes("<p>Compared with the ticket's title only.</p>"),
  );
  assert.ok(!html.includes("Compared with:"));
});

test("ticket alignment: one criterion that is not the title is still listed", () => {
  const review = withAlignment(ticketChecked({ compared: ["Something else"], mismatches: [] }));
  assert.ok(renderMarkdown(review).includes("Compared with:\n\n- Something else\n"));
});

test("ticket alignment: a title-only comparison is worded so in the chat line and the table row", () => {
  const a = ticketChecked();
  const review = withAlignment({ ...a, compared: [a.ticket.summary], mismatches: oneMismatch });
  assert.ok(
    renderChat(review, POINTER).includes(
      "Ticket ABC-123: 1 mismatch against the ticket's title only, listed in the full review.",
    ),
  );
  assert.ok(
    renderMarkdown(review).includes(
      "| Ticket alignment | checked against ABC-123: 1 mismatch, title only |",
    ),
  );
});
