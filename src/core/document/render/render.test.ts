import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { renderMermaid } from "../../diagram/render/mermaid.ts";
import type { DocumentFile } from "../draft.ts";
import { documentDiagram } from "../types.ts";
import { CHAT_GOTCHAS, CHAT_PURPOSE_CHARS, renderExplanationChat } from "./chat.ts";
import { NO_DEPENDENCIES, NO_GOTCHAS, renderExplanationMarkdown } from "./markdown.ts";
import { firstParagraph } from "./words.ts";

const VECTORS = ["explanation", "explanation-empty", "explanation-long"];
const POINTER = ".tars/explain/2026-12-12T10-00-00-x.md";

function vector(name: string): DocumentFile {
  return JSON.parse(readFileSync(`src/core/document/vectors/${name}.json`, "utf8"));
}

/** Compares with the saved file; TARS_UPDATE_EXPECTED=1 rewrites it. A missing file fails. */
function expected(name: string, actual: string): void {
  const path = `src/core/document/render/expected/${name}`;
  if (process.env.TARS_UPDATE_EXPECTED === "1") writeFileSync(path, actual);
  assert.ok(existsSync(path), `${path} is missing; run with TARS_UPDATE_EXPECTED=1`);
  assert.equal(actual, readFileSync(path, "utf8"), path);
}

for (const name of VECTORS) {
  test(`snapshot: ${name}, chat and Markdown`, () => {
    expected(`${name}.chat.md`, renderExplanationChat(vector(name), POINTER));
    expected(`${name}.md`, renderExplanationMarkdown(vector(name)));
  });

  test(`${name}: chat is at most 24 lines with one final newline; the Markdown embeds the Mermaid`, () => {
    const chat = renderExplanationChat(vector(name), POINTER);
    assert.ok(chat.trimEnd().split("\n").length <= 24, chat);
    assert.ok(chat.endsWith("\n") && !chat.endsWith("\n\n"));
    assert.ok(!chat.includes("```"));
    const md = renderExplanationMarkdown(vector(name));
    assert.ok(
      md.includes(
        `\`\`\`mermaid\n${renderMermaid(documentDiagram(vector(name).document) as never)}\`\`\`\n`,
      ),
    );
    assert.ok(!/N\/A/.test(md) && md.endsWith("\n") && !md.endsWith("\n\n"));
    for (const h of ["Purpose", "Entry points", "Flow", "Dependencies", "Gotchas"]) {
      assert.ok(md.includes(`\n## ${h}\n`), h);
    }
  });
}

test("empty dependencies and gotchas say so, in the file and in chat counts", () => {
  const md = renderExplanationMarkdown(vector("explanation-empty"));
  assert.ok(md.includes(`## Dependencies\n\n${NO_DEPENDENCIES}\n`));
  assert.ok(md.includes(`## Gotchas\n\n${NO_GOTCHAS}\n`));
  const chat = renderExplanationChat(vector("explanation-empty"), POINTER);
  assert.ok(chat.includes("1 entry point · flow of 5 steps · 0 dependencies · 0 gotchas"));
  assert.ok(!chat.includes("Gotchas:"));
});

test("a long purpose is cut at a word and a long list is counted", () => {
  const chat = renderExplanationChat(vector("explanation-long"), POINTER);
  const purpose = chat.split("\n")[3] as string;
  assert.ok(purpose.endsWith("…") && purpose.length <= CHAT_PURPOSE_CHARS);
  assert.ok(!chat.includes("Second paragraph"));
  assert.equal(CHAT_GOTCHAS, 5);
  assert.ok(chat.includes("… 2 more in the file"));
  assert.ok(chat.includes("… 2 more warnings in the file"));
});

test("a name is escaped in the Markdown and not in chat", () => {
  const md = renderExplanationMarkdown(vector("explanation"));
  assert.ok(md.includes("- **qty \\| max** ·"));
  assert.ok(md.includes("- **stripe\\_\\***: Prices"));
});

test("firstParagraph", () => {
  assert.equal(firstParagraph("a b\nc\n\nd", 50), "a b c");
  assert.equal(firstParagraph("aaaa bbbb cccc", 10), "aaaa bbbb…");
  assert.equal(firstParagraph("aaaa bbbbbb cccc", 10), "aaaa…");
  assert.equal(firstParagraph("abcdefghijkl", 5), "abcd…");
});
