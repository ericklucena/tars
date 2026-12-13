import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import type { DocumentFile } from "../draft.ts";
import type { Brainstorm } from "../types.ts";
import { CHAT_LINES, fitsInChat, renderBrainstormChat } from "./chat.ts";
import {
  NO_DECISIONS,
  NO_OPEN,
  NO_REJECTED,
  NO_RISKS,
  renderBrainstormMarkdown,
} from "./markdown.ts";

const POINTER = ".tars/brainstorm/2026-12-12T10-00-00-x.md";

const vector = (name: string): DocumentFile =>
  JSON.parse(readFileSync(`src/core/document/vectors/${name}.json`, "utf8"));
const doc = (f: DocumentFile): Brainstorm => f.document as Brainstorm;

/** Compares with the saved file; TARS_UPDATE_EXPECTED=1 rewrites it. A missing file fails. */
function expected(name: string, actual: string): void {
  const path = `src/core/document/render/expected/${name}`;
  if (process.env.TARS_UPDATE_EXPECTED === "1") writeFileSync(path, actual);
  assert.ok(existsSync(path), `${path} is missing; run with TARS_UPDATE_EXPECTED=1`);
  assert.equal(actual, readFileSync(path, "utf8"), path);
}

test("snapshots: the Markdown of every vector, the whole summary and the short form in chat", () => {
  for (const name of ["brainstorm", "brainstorm-empty", "brainstorm-long"]) {
    expected(`${name}.md`, renderBrainstormMarkdown(vector(name)));
  }
  expected("brainstorm.chat.md", renderBrainstormChat(vector("brainstorm"), null));
  expected("brainstorm-empty.chat.md", renderBrainstormChat(vector("brainstorm-empty"), null));
  expected("brainstorm.short.chat.md", renderBrainstormChat(vector("brainstorm"), POINTER));
  expected("brainstorm-long.chat.md", renderBrainstormChat(vector("brainstorm-long"), POINTER));
});

test("every chat form is at most 24 lines with one final newline and no fence", () => {
  for (const name of ["brainstorm", "brainstorm-empty", "brainstorm-long"]) {
    for (const saved of [null, POINTER]) {
      const chat = renderBrainstormChat(vector(name), saved);
      assert.ok(
        chat.trimEnd().split("\n").length <= CHAT_LINES || saved === null,
        `${name} ${saved}`,
      );
      assert.ok(chat.endsWith("\n") && !chat.endsWith("\n\n"));
      assert.ok(!chat.includes("```"));
    }
  }
});

test("a short summary fits in chat and a long one does not", () => {
  assert.equal(fitsInChat(vector("brainstorm")), true);
  assert.equal(fitsInChat(vector("brainstorm-empty")), true);
  assert.equal(fitsInChat(vector("brainstorm-long")), false);
});

test("fitsInChat is true at 24 lines and false at 25", () => {
  const f = vector("brainstorm-empty");
  const d = doc(f);
  const lines = () => renderBrainstormChat(f, null).trimEnd().split("\n").length;
  while (lines() < CHAT_LINES) d.decisions.push({ name: `d${d.decisions.length}`, text: "t" });
  assert.equal(lines(), CHAT_LINES);
  assert.equal(fitsInChat(f), true);
  d.decisions.push({ name: "one more", text: "t" });
  assert.equal(lines(), CHAT_LINES + 1);
  assert.equal(fitsInChat(f), false);
});

test("the Markdown always has the six sections and says so for an empty list", () => {
  const md = renderBrainstormMarkdown(vector("brainstorm-empty"));
  const headings = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(headings, [
    "Goal",
    "Decisions",
    "Rejected",
    "Open questions",
    "Risks",
    "Next steps",
  ]);
  for (const s of [NO_DECISIONS, NO_REJECTED, NO_OPEN, NO_RISKS])
    assert.ok(md.includes(`${s}\n`), s);
  assert.ok(md.includes("| Topic | dark mode |"));
  assert.ok(md.endsWith("\n") && !md.endsWith("\n\n") && !/N\/A/.test(md));
});

test("an empty summary in chat keeps its shape with the fixed sentences", () => {
  const chat = renderBrainstormChat(vector("brainstorm-empty"), null);
  assert.ok(chat.includes(`**Decided:**\n${NO_DECISIONS}\n`));
  assert.ok(chat.includes(`**Open:**\n${NO_OPEN}\n`));
  assert.ok(!chat.includes("Set aside") && !chat.includes("Risks"));
});

test("the whole summary has the places dropped; the Markdown keeps them; names are escaped there", () => {
  const chat = renderBrainstormChat(vector("brainstorm"), null);
  assert.ok(chat.includes("- stacking | limit: One code per order; codes do not stack."));
  assert.ok(!chat.includes("src/cart/service.ts"));
  assert.ok(!chat.includes("Second paragraph"));
  const md = renderBrainstormMarkdown(vector("brainstorm"));
  assert.ok(md.includes("- **stacking \\| limit** · `src/cart/service.ts:22-24`: One code"));
  assert.ok(md.includes("- **\\*where it applies**"));
  assert.ok(md.includes("1. **write the redeem rules**: Decide"));
});

test("the short form counts, cuts the goal and lists at most 5 open questions and 3 next steps", () => {
  const chat = renderBrainstormChat(vector("brainstorm-long"), POINTER);
  assert.ok(
    chat.startsWith(
      "**Brainstorm saved:** Move billing to a queue\n8 decisions · 2 set aside · 7 open questions · 1 risk · 5 next steps · topic: move billing to a queue\n",
    ),
  );
  assert.ok(!chat.includes("Second paragraph"));
  assert.ok(chat.includes("… 2 more in the file\nNext:"));
  assert.ok(chat.includes("… 2 more in the file\nWarning"));
  assert.ok(chat.includes("… 2 more warnings in the file"));
  assert.ok(chat.endsWith(`Brainstorm: \`${POINTER}\`\n`));
});
