import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { renderMermaid } from "../../diagram/render/mermaid.ts";
import type { DocumentFile } from "../draft.ts";
import type { Onboarding } from "../types.ts";
import { CHAT_PURPOSE_CHARS, CHAT_START, renderOnboardingChat } from "./chat.ts";
import {
  NO_CONVENTIONS,
  NO_RUN_COMMAND,
  NO_TEST_COMMAND,
  renderOnboardingMarkdown,
} from "./markdown.ts";

const VECTORS = ["onboarding", "onboarding-empty", "onboarding-long"];
const POINTER = ".tars/onboarding/2026-12-12T10-00-00-x.md";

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
    expected(`${name}.chat.md`, renderOnboardingChat(vector(name), POINTER));
    expected(`${name}.md`, renderOnboardingMarkdown(vector(name)));
  });

  test(`${name}: chat is at most 24 lines, no fence; the Markdown has six sections and the Mermaid`, () => {
    const chat = renderOnboardingChat(vector(name), POINTER);
    assert.ok(chat.trimEnd().split("\n").length <= 24, chat);
    assert.ok(chat.endsWith("\n") && !chat.endsWith("\n\n"));
    assert.ok(!chat.includes("```"));
    assert.ok(chat.startsWith("**Onboarding guide saved:** "));
    assert.ok(chat.includes(`Guide: \`${POINTER}\``));
    const md = renderOnboardingMarkdown(vector(name));
    const d = vector(name).document as Onboarding;
    assert.ok(md.includes(`\`\`\`mermaid\n${renderMermaid(d.architecture.diagram)}\`\`\`\n`));
    assert.ok(!/N\/A/.test(md) && md.endsWith("\n") && !md.endsWith("\n\n"));
    const headings = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    assert.deepEqual(headings.slice(0, 6), [
      "What it does",
      "How to run",
      "How to test",
      "Architecture",
      "Conventions",
      "Where to start",
    ]);
  });
}

test("a guide with nothing to list says so in each section", () => {
  const md = renderOnboardingMarkdown(vector("onboarding-empty"));
  assert.ok(md.includes(`## How to run\n\n${NO_RUN_COMMAND}\n`));
  assert.ok(md.includes(`## How to test\n\n${NO_TEST_COMMAND}\n`));
  assert.ok(md.includes(`## Conventions\n\n${NO_CONVENTIONS}\n`));
  assert.ok(!md.includes("Requirements:") && !md.includes("Commands:"));
  const chat = renderOnboardingChat(vector("onboarding-empty"), POINTER);
  assert.ok(
    chat.includes("0 run commands · 0 test commands · 1 part · 0 conventions · 1 place to start"),
  );
});

test("optional text is shown only when given; the parts list only when a part has a source", () => {
  const full = renderOnboardingMarkdown(vector("onboarding"));
  assert.ok(full.includes("Copy `.env.example` to `.env`"));
  assert.ok(full.includes("Where the parts are:\n\n- **CartPage** · `src/cart/page.ts`\n"));
  const f = vector("onboarding");
  const d = f.document as Onboarding;
  if (d.architecture.diagram.kind !== "component") throw new Error("vector");
  for (const n of d.architecture.diagram.nodes) delete n.source;
  assert.ok(!renderOnboardingMarkdown(f).includes("Where the parts are:"));
});

test("a command with a backtick is a safe code span, a name is escaped, where to start is numbered", () => {
  const md = renderOnboardingMarkdown(vector("onboarding"));
  assert.ok(md.includes("- `` npm run dev -- --port=`$PORT` `` · `package.json:9`: Starts"));
  assert.ok(md.includes("- **qty \\| max** ·"));
  assert.ok(md.includes("- **stripe\\_\\***"));
  assert.ok(md.includes("1. **src/cart/service.ts**"));
  assert.ok(md.includes("2. **src/cart/page.ts**"));
});

test("a long whatItDoes is cut, places to start and warnings are counted", () => {
  const chat = renderOnboardingChat(vector("onboarding-long"), POINTER);
  const para = chat.split("\n")[3] as string;
  assert.ok(para.endsWith("…") && para.length <= CHAT_PURPOSE_CHARS);
  assert.ok(!chat.includes("Second paragraph"));
  assert.equal(CHAT_START, 5);
  assert.ok(chat.includes("… 3 more in the file"));
  assert.ok(chat.includes("… 2 more warnings in the file"));
});
