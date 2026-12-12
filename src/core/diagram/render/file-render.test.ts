import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import type { DiagramFile } from "../draft.ts";
import { CHAT_MERMAID_LINES, CHAT_WARNINGS, renderDiagramChat } from "./chat.ts";
import { renderDiagramMarkdown } from "./markdown.ts";
import { renderMermaid } from "./mermaid.ts";
import { countSteps, kindText } from "./words.ts";

const VECTORS = ["sequence", "er", "c4-warnings"];
const POINTER = ".tars/diagrams/2026-12-12T10-00-00-x.md";

function vector(name: string): DiagramFile {
  return JSON.parse(readFileSync(`src/core/diagram/file-vectors/${name}.json`, "utf8"));
}

/** Compares with the saved file; TARS_UPDATE_EXPECTED=1 rewrites it. A missing file fails. */
function expected(name: string, actual: string): void {
  const path = `src/core/diagram/render/expected/${name}`;
  if (process.env.TARS_UPDATE_EXPECTED === "1") writeFileSync(path, actual);
  assert.ok(existsSync(path), `${path} is missing; run with TARS_UPDATE_EXPECTED=1`);
  assert.equal(actual, readFileSync(path, "utf8"), path);
}

for (const name of VECTORS) {
  test(`snapshot: ${name}, chat and Markdown`, () => {
    expected(`file-${name}.chat.md`, renderDiagramChat(vector(name), POINTER));
    expected(`file-${name}.md`, renderDiagramMarkdown(vector(name)));
  });

  test(`${name}: the chat block is at most 24 lines and ends with one newline`, () => {
    const chat = renderDiagramChat(vector(name), POINTER);
    assert.ok(chat.trimEnd().split("\n").length <= 24, chat);
    assert.ok(chat.endsWith("\n") && !chat.endsWith("\n\n"));
  });

  test(`${name}: the Markdown has the Mermaid of the diagram and no N/A`, () => {
    const md = renderDiagramMarkdown(vector(name));
    assert.ok(md.includes(`\`\`\`mermaid\n${renderMermaid(vector(name).diagram)}\`\`\`\n`));
    assert.ok(!/N\/A/.test(md) && md.endsWith("\n") && !md.endsWith("\n\n"));
  });
}

test("a large diagram is not in the chat; a small one is", () => {
  const big = renderDiagramChat(vector("sequence"), POINTER);
  assert.ok(!big.includes("```mermaid"));
  assert.ok(big.includes("Too large for chat (21 lines of Mermaid); the file shows it."));
  const small = renderDiagramChat(vector("c4-warnings"), POINTER);
  assert.ok(small.includes("```mermaid\nC4Context\n"));
  assert.ok(!small.includes("Too large"));
});

test("the limit is exactly CHAT_MERMAID_LINES lines of Mermaid", () => {
  const file = vector("c4-warnings");
  const lines = () => renderMermaid(file.diagram).trimEnd().split("\n").length;
  assert.equal(CHAT_MERMAID_LINES, 12);
  while (lines() < CHAT_MERMAID_LINES) {
    if (file.diagram.kind !== "c4") throw new Error("c4 expected");
    file.diagram.relations.push({ from: "buyer", to: "shop", label: "Again" });
  }
  assert.equal(lines(), 12);
  assert.ok(renderDiagramChat(file, POINTER).includes("```mermaid"));
  if (file.diagram.kind !== "c4") throw new Error("c4 expected");
  file.diagram.relations.push({ from: "buyer", to: "shop", label: "Once more" });
  assert.equal(lines(), 13);
  assert.ok(renderDiagramChat(file, POINTER).includes("Too large for chat (13 lines"));
});

test("warnings: the first three are listed, the rest counted; none without warnings", () => {
  const chat = renderDiagramChat(vector("c4-warnings"), POINTER);
  assert.equal(CHAT_WARNINGS, 3);
  assert.equal(chat.split("\n").filter((l) => l.startsWith("Warning: ")).length, 3);
  assert.ok(chat.includes("… 1 more warning in the file"));
  assert.ok(!chat.includes("a fourth warning"));
  const none = renderDiagramChat(vector("sequence"), POINTER);
  assert.ok(
    !none.includes("Warning") && !renderDiagramMarkdown(vector("sequence")).includes("## Warnings"),
  );
  assert.ok(renderDiagramMarkdown(vector("c4-warnings")).includes("- a fourth warning"));
});

test("the chat block names the saved file last and quotes the subject", () => {
  const lines = renderDiagramChat(vector("er"), POINTER).trimEnd().split("\n");
  assert.equal(lines[0], "**Diagram saved:** Orders data");
  assert.ok(lines[1]?.endsWith("· subject: er"));
  assert.equal(lines.at(-1), `Diagram: \`${POINTER}\``);
});

test("the Markdown lists where each sourced item is, and has no list without sources", () => {
  const md = renderDiagramMarkdown(vector("sequence"));
  assert.ok(
    md.includes("## Where it is in the code\n\n- **Cart service** · `src/cart/service.ts:10-40`\n"),
  );
  const many = renderDiagramMarkdown(vector("er"));
  assert.ok(many.includes("- **Customer Account** · `db/schema.sql:1-12`"));
  assert.ok(many.includes("- **Order line** · `db/lines.sql`"));
  const file = vector("sequence");
  if (file.diagram.kind !== "sequence") throw new Error("sequence expected");
  delete file.diagram.participants[2]?.source;
  assert.ok(!renderDiagramMarkdown(file).includes("Where it is in the code"));
});

test("the description is in the Markdown when there is one, and the table cell is escaped", () => {
  assert.ok(renderDiagramMarkdown(vector("c4-warnings")).includes("Who uses the shop"));
  assert.ok(!renderDiagramMarkdown(vector("er")).includes("undefined"));
  const file = vector("er");
  file.subject = "a | b";
  assert.ok(renderDiagramMarkdown(file).includes("| Subject | a \\| b |"));
});

test("kindText: each kind and level, singular and plural", () => {
  const f = (name: string) => vector(name).diagram;
  assert.equal(kindText(f("sequence")), "Sequence diagram · 4 participants · 11 steps");
  assert.equal(kindText(f("er")), "ER diagram · 5 entities · 4 relationships");
  assert.equal(kindText(f("c4-warnings")), "C4 context diagram · 5 elements · 3 relations");
  const small = {
    ...f("er"),
    entities: [f("er").kind === "er" ? (f("er") as { entities: unknown[] }).entities[0] : 0],
    relationships: [],
  };
  assert.equal(kindText(small as never), "ER diagram · 1 entity · 0 relationships");
  const comp = { kind: "component", title: "t", nodes: [{}, {}], edges: [{}] };
  assert.equal(kindText(comp as never), "Component diagram · 2 parts · 1 connection");
  const one = { kind: "component", title: "t", nodes: [{}], edges: [] };
  assert.equal(kindText(one as never), "Component diagram · 1 part · 0 connections");
  const cont = { kind: "c4", level: "container", title: "t", elements: [{}], relations: [{}] };
  assert.equal(kindText(cont as never), "C4 container diagram · 1 element · 1 relation");
});

test("countSteps counts a block and everything inside it", () => {
  const d = vector("sequence").diagram;
  if (d.kind !== "sequence") throw new Error("sequence expected");
  assert.equal(countSteps(d.steps), 11);
  assert.equal(countSteps([]), 0);
});
