import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { renderMrChat } from "../../core/mr/render/chat.ts";
import { answerOf, linesAfterBlock, scrubPaths, writeAnswer } from "./answer.ts";
import { passingRun } from "./mr-fixtures.ts";

const esc = "\u001b";

test("answerOf, Junie: the lines after the last TASK RESULT, without colour codes", () => {
  const log = `${esc}[38;5;247mnoise${esc}[0m\n${esc}[1mTASK RESULT${esc}[0m\nold\n● TASK RESULT\n${esc}[38;5;247mline 1${esc}[0m  \n\nline 2\n\n\n`;
  assert.equal(answerOf(log, "junie"), "line 1\n\nline 2");
  assert.equal(answerOf("no marker\n", "junie"), null);
  assert.equal(answerOf("TASK RESULT\n\n  \n", "junie"), null);
});

test("answerOf, Claude Code: the whole log", () => {
  assert.equal(answerOf("a  \n\nb\n\n\n", "claude"), "a\n\nb");
  assert.equal(answerOf("\n\n", "claude"), null);
});

test("scrubPaths", () => {
  const tmp = "/var/folders/x/T";
  const text =
    "/private/var/folders/x/T/tars-mreval-AbC123/.tars/mr/a.md and /var/folders/x/T/tars-eval-Q1/b " +
    "/var/folders/x/T/other/c and tars-mreval-AbC123 and /Users/me/p";
  assert.equal(
    scrubPaths(text, tmp, "/Users/me"),
    "<project>/.tars/mr/a.md and <project>/b /var/folders/x/T/other/c and tars-mreval-AbC123 and ~/p",
  );
  assert.equal(
    scrubPaths("/private/var/folders/x/T/tars-mreval-A/x", "/private/var/folders/x/T", "/h"),
    "<project>/x",
  );
});

const chat = renderMrChat(passingRun().json, "<saved>");
const block = chat.replace("<saved>", ".tars/mr/a.md");

test("linesAfterBlock", () => {
  const find = (answer: string) => linesAfterBlock(answer, chat, "<saved>");
  assert.deepEqual(find(block), { after: 0, longest: 0 });
  assert.deepEqual(find(`${block}\nDone.`), { after: 1, longest: 5 });
  assert.equal(find(`${block}\n\na\nb\nc`)?.after, 3);
  assert.equal(find(`${block}\n### Changes\n- x\n### Verification\n- y`)?.after, 4);
  // a retyped absolute path still ends the block; a humor line before it is not counted
  const abs = block.replace(".tars/mr/a.md", "/tmp/p/.tars/mr/a.md");
  assert.equal(find(`Humor warning\n${abs}`)?.after, 0);
  // a Draft line in a preamble: the last one is the block
  assert.equal(find(`Draft: \`x\`\n${block}\nok`)?.after, 1);
  assert.equal(find("nothing like it"), null);
});

test("linesAfterBlock: a block that ends in a warning line is matched exactly", () => {
  const withWarning = "Draft: `<saved>`\n\nWarnings:\nworking tree has uncommitted changes\n";
  assert.equal(
    linesAfterBlock(
      "Draft: `x`\n\nWarnings:\nworking tree has uncommitted changes\ntail",
      withWarning,
      "<saved>",
    )?.after,
    1,
  );
  assert.equal(linesAfterBlock("Draft: `x`\nWarnings:", withWarning, "<saved>"), null);
});

test("writeAnswer writes the scrubbed answer, or nothing", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tars-answer-"));
  const base = join(dir, "run-1");
  assert.equal(await writeAnswer(base, "claude"), false);
  writeFileSync(`${base}.log`, "\n\n");
  assert.equal(await writeAnswer(base, "claude"), false);
  assert.equal(existsSync(`${base}.answer.txt`), false);
  writeFileSync(`${base}.log`, "hello\n");
  assert.equal(await writeAnswer(base, "claude"), true);
  assert.equal(readFileSync(`${base}.answer.txt`, "utf8"), "hello\n");
});
