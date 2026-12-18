import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import type { MrDescription } from "../types.ts";
import { CHAT_WARNINGS, renderMrChat } from "./chat.ts";
import { renderMrMarkdown } from "./markdown.ts";

const VECTORS = ["full", "minimal", "worst", "short-ticket"];
const POINTER = ".tars/mr/2026-12-12T10-00-00-x.md";

function vector(name: string): MrDescription {
  return JSON.parse(readFileSync(`src/core/mr/vectors/${name}.json`, "utf8")) as MrDescription;
}

/** Compares with the saved file; TARS_UPDATE_EXPECTED=1 rewrites it. A missing file fails. */
function expected(name: string, actual: string): void {
  const path = `src/core/mr/render/expected/${name}`;
  if (process.env.TARS_UPDATE_EXPECTED === "1") writeFileSync(path, actual);
  assert.ok(existsSync(path), `${path} is missing; run with TARS_UPDATE_EXPECTED=1`);
  assert.equal(actual, readFileSync(path, "utf8"), path);
}

const headings = (md: string): string[] =>
  md
    .split("\n")
    .filter((l) => l.startsWith("## "))
    .map((l) => l.slice(3));

for (const name of VECTORS) {
  test(`snapshot: ${name}, chat and Markdown`, () => {
    expected(`${name}.chat.md`, renderMrChat(vector(name), POINTER));
    expected(`${name}.md`, renderMrMarkdown(vector(name)));
  });

  test(`${name}: the chat block is at most 24 lines and nothing says N/A`, () => {
    const chat = renderMrChat(vector(name), POINTER);
    assert.ok(chat.trimEnd().split("\n").length <= 24, chat);
    assert.ok(chat.endsWith("\n") && !chat.endsWith("\n\n"));
    assert.ok(!/N\/A/.test(chat) && !/N\/A/.test(renderMrMarkdown(vector(name))));
  });
}

test("short form: three sections, the approach in the summary, the risk on one line", () => {
  const mr = vector("minimal");
  const md = renderMrMarkdown(mr);
  assert.deepEqual(headings(md), ["Summary", "How it was tested", "Risk and rollback"]);
  assert.ok(md.startsWith(`## Summary\n\n${mr.summary}\n\n${mr.approach}\n\n## How it was tested`));
  assert.ok(md.includes("No evidence of testing in the changed files or the commit messages."));
  assert.ok(
    md.endsWith(
      `## Risk and rollback\n\n**Risk: low.** ${mr.risk.reason} **Rollback:** ${mr.risk.rollback}\n`,
    ),
  );
  assert.ok(
    !md.includes("Ticket") && !md.includes("Read in this order:") && !md.includes("<details>"),
  );
});

test("full form: the sections in order, with no Ticket section", () => {
  assert.deepEqual(headings(renderMrMarkdown(vector("full"))), [
    "Summary",
    "Approach",
    "Reviewer guide",
    "Known issues",
    "How it was tested",
    "Risk and rollback",
    "Migrations and deployment",
    "Screenshots",
  ]);
});

test("full form: a numbered reading order, and Changes folded under the approach", () => {
  const mr = vector("full");
  const md = renderMrMarkdown(mr);
  assert.ok(
    md.includes(
      "Read in this order:\n1. `src/main/java/app/UserService.java`: the login flow, top to bottom\n2. `src/main/java/app/UserRepo.java`: the query",
    ),
  );
  assert.ok(md.includes("<details>\n<summary>Changes (2 areas)</summary>\n\n**User lookup**\n"));
  assert.ok(md.includes("\n\n</details>\n\n## Reviewer guide"));
  const { changes: _changes, ...rest } = mr;
  assert.ok(!renderMrMarkdown(rest).includes("<details>"));
  const one = renderMrMarkdown({ ...mr, changes: mr.changes?.slice(0, 1) });
  assert.ok(one.includes("<summary>Changes (1 area)</summary>"));
});

test("the title is not in the Markdown body", () => {
  const md = renderMrMarkdown(vector("full"));
  assert.ok(!md.includes("ABC-123 feat: Add login form"));
  assert.ok(!md.startsWith("# "));
});

test("the ticket: a line in the summary, in both forms; none without a key", () => {
  const full = vector("full");
  assert.ok(
    renderMrMarkdown(full).startsWith(
      "## Summary\n\n**Ticket:** [ABC-123](https://jira.example.test/browse/ABC-123) (also ABC-124, ABC-130)\n\nUsers",
    ),
  );
  const short = renderMrMarkdown(vector("short-ticket"));
  assert.ok(
    short.startsWith(
      "## Summary\n\n**Ticket:** [ABC-7: Fix the wrong command in the README](https://jira.example.test/browse/ABC-7) (also ABC-8)\n\n",
    ),
  );
  const bare = renderMrMarkdown({
    ...full,
    ticket: { ...(full.ticket as NonNullable<typeof full.ticket>), url: null, others: [] },
  });
  assert.ok(bare.startsWith("## Summary\n\n**Ticket:** ABC-123\n\nUsers"));
  for (const mr of [{ ...full, ticket: null }, vector("minimal")]) {
    assert.ok(!renderMrMarkdown(mr).includes("Ticket"));
  }
});

test("the ticket's title is in the link text, escaped; without a link it follows the key", () => {
  const worst = renderMrMarkdown(vector("worst"));
  assert.ok(worst.includes("**Ticket:** A\\_B-1: Sign in \\*from\\* the \\[web\\] client ("));
  const full = vector("full");
  const t = full.ticket as NonNullable<typeof full.ticket>;
  const bare = renderMrMarkdown({
    ...full,
    ticket: { ...t, url: null, others: [], summary: "A title" },
  });
  assert.ok(bare.startsWith("## Summary\n\n**Ticket:** ABC-123: A title\n\nUsers"));
});

test("a ticket URL with parentheses or spaces cannot end the link early", () => {
  const mr = vector("full");
  const t = { ...(mr.ticket as NonNullable<typeof mr.ticket>), url: "https://x.test/a (b)/ABC-1" };
  assert.ok(renderMrMarkdown({ ...mr, ticket: t }).includes("(https://x.test/a%20%28b%29/ABC-1)"));
});

test("worst: paths and areas are escaped, the model's Markdown is passed through", () => {
  const md = renderMrMarkdown(vector("worst"));
  assert.ok(md.includes("**Area \\`1\\` \\| x\\_1**"));
  assert.ok(md.includes("1. ``src/we`ird|dir/File1.java``: note 1"));
  assert.ok(
    md.includes("- Commit `1111111` commit\\_1 with \\*stars\\* and \\[brackets\\]: ran them"),
  );
  assert.ok(md.includes("\n- one\n- two\n"));
});

test("the reviewer guide: skip and questions blocks, each only when present", () => {
  const full = vector("full");
  const md = renderMrMarkdown(full);
  assert.ok(
    md.includes(
      "Can be skipped:\n- `src/test/java/app/UserServiceTest.java`: covered under How it was tested",
    ),
  );
  assert.ok(
    md.includes(
      "Questions for the reviewer:\n- Should a locked account get the same reply as a wrong password?",
    ),
  );
  assert.ok(md.indexOf("Can be skipped:") < md.indexOf("What matters:"));
  assert.ok(md.indexOf("What matters:") < md.indexOf("Questions for the reviewer:"));
  const { skip: _skip, questions: _questions, ...guide } = full.reviewerGuide;
  const bare = renderMrMarkdown({ ...full, reviewerGuide: guide });
  assert.ok(!bare.includes("Can be skipped:") && !bare.includes("Questions for the reviewer:"));
  const skipOnly = renderMrMarkdown({
    ...full,
    reviewerGuide: { ...guide, skip: full.reviewerGuide.skip },
  });
  assert.ok(
    skipOnly.includes("Can be skipped:") && !skipOnly.includes("Questions for the reviewer:"),
  );
  const questionsOnly = renderMrMarkdown({
    ...full,
    reviewerGuide: { ...guide, questions: full.reviewerGuide.questions },
  });
  assert.ok(
    questionsOnly.includes("Questions for the reviewer:") &&
      !questionsOnly.includes("Can be skipped:"),
  );
});

test("diagrams: one Mermaid block after the approach, or Before and After; none without", () => {
  const full = renderMrMarkdown(vector("full"));
  const approach = full.slice(full.indexOf("## Approach"), full.indexOf("## Reviewer guide"));
  assert.equal(approach.split("```mermaid").length - 1, 1);
  assert.ok(approach.indexOf("```mermaid") < approach.indexOf("<details>"));
  assert.ok(approach.includes("sequenceDiagram"));
  const worst = renderMrMarkdown(vector("worst"));
  const at = (t: string) => worst.indexOf(t);
  assert.ok(at("**Before**\n\n```mermaid") > 0);
  assert.ok(at("**Before**") < at("**After**\n\n```mermaid"));
  assert.equal(worst.split("```mermaid").length - 1, 3);
  const { diagrams: _d, ...plain } = vector("full");
  assert.ok(!renderMrMarkdown(plain).includes("```mermaid"));
});

test("a deployment diagram: after the deployment notes, named in chat; none without", () => {
  const worst = renderMrMarkdown(vector("worst"));
  const notes = worst.slice(
    worst.indexOf("## Migrations and deployment"),
    worst.indexOf("## Screenshots"),
  );
  assert.ok(
    notes.startsWith(
      "## Migrations and deployment\n\nRun the migration first.\n\n```mermaid\nerDiagram\n",
    ),
  );
  const full = renderMrMarkdown(vector("full"));
  const plain = full.slice(
    full.indexOf("## Migrations and deployment"),
    full.indexOf("## Screenshots"),
  );
  assert.ok(!plain.includes("```mermaid"));
  const line = (mr: MrDescription) =>
    renderMrChat(mr, POINTER)
      .split("\n")
      .find((l) => / form: /.test(l));
  assert.ok(line(vector("worst"))?.includes(", Migrations and deployment (diagram), Screenshots"));
  assert.ok(line(vector("full"))?.includes(", Migrations and deployment, Screenshots"));
});

test("Known issues and Changes appear only when present, in Markdown and chat", () => {
  const { changes: _changes, knownIssues: _known, ...rest } = vector("full");
  const md = renderMrMarkdown(rest);
  assert.ok(!md.includes("Changes (") && !headings(md).includes("Known issues"));
  const line = (mr: MrDescription) =>
    renderMrChat(mr, POINTER)
      .split("\n")
      .find((l) => / form: /.test(l));
  assert.equal(
    line(rest),
    "Full form: Summary, Approach (diagram), Reviewer guide, How it was tested, Risk and rollback, Migrations and deployment, Screenshots",
  );
  assert.equal(
    line(vector("full")),
    "Full form: Summary, Approach (diagram), Changes (2 areas), Reviewer guide, Known issues, How it was tested, Risk and rollback, Migrations and deployment, Screenshots",
  );
  const { diagrams: _d, ...plain } = vector("full");
  assert.ok(line(plain)?.startsWith("Full form: Summary, Approach, Changes (2 areas),"));
  assert.ok(line(vector("worst"))?.startsWith("Full form: Summary, Approach (before and after),"));
  assert.equal(
    line(vector("minimal")),
    "Short form: Summary, How it was tested, Risk and rollback",
  );
});

test("the screenshots are a task list", () => {
  assert.ok(renderMrMarkdown(vector("full")).includes("- [ ] The login form, empty"));
});

test("chat: no key leaves the key part out; the evidence and review lines are conditional", () => {
  const minimal = renderMrChat(vector("minimal"), POINTER).split("\n");
  assert.equal(minimal[0], "**MR description drafted.** docs · risk low");
  assert.ok(minimal.includes("No evidence of testing found."));
  assert.ok(!minimal.some((l) => l.startsWith("Based on review")));
  const full = renderMrChat(vector("full"), POINTER).split("\n");
  assert.equal(full[0], "**MR description drafted.** feat · ABC-123 · risk medium");
  const worst = renderMrChat(vector("worst"), POINTER).split("\n");
  assert.equal(worst[0], "**MR description drafted.** refactor · A\\_B-1 · risk high");
  assert.ok(!full.includes("No evidence of testing found."));
  assert.ok(full.some((l) => l.startsWith("Based on review: `.tars/reviews/")));
});

test("chat: what the review left open is told, in counts, only when there is some", () => {
  const line = (mr: MrDescription): string | undefined =>
    renderMrChat(mr, POINTER)
      .split("\n")
      .find((l) => l.startsWith("Open in that review"));
  const full = vector("full");
  assert.equal(line(full), "Open in that review: major 1. The description does not list them.");
  assert.equal(
    line(vector("worst")),
    "Open in that review: blocker 1 · major 2. The description does not list them.",
  );
  const review = full.review as NonNullable<typeof full.review>;
  const blockerOnly = { ...full, review: { ...review, open: { blocker: 2, major: 0 } } };
  assert.equal(
    line(blockerOnly),
    "Open in that review: blocker 2. The description does not list them.",
  );
  assert.equal(line({ ...full, review: { ...review, open: { blocker: 0, major: 0 } } }), undefined);
  assert.equal(line({ ...full, review: null }), undefined);
  const lines = renderMrChat(full, POINTER).split("\n");
  const at = lines.findIndex((l) => l.startsWith("Based on review"));
  assert.ok(lines[at + 1]?.startsWith("Open in that review"));
});

test("chat: warnings are capped and counted", () => {
  const chat = renderMrChat(vector("worst"), POINTER);
  const listed = chat.split("\n").filter((l) => l.startsWith("warning number "));
  assert.equal(listed.length, CHAT_WARNINGS);
  assert.ok(chat.includes("… 4 more warnings in the saved file"));
});
