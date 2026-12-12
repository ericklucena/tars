import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkDocument } from "../../core/document/check.ts";
import type { DocumentDraft } from "../../core/document/draft.ts";
import { validateDocumentDraft } from "../../core/document/validate.ts";

const skill = readFileSync("extensions/tars/skills/tars-code-explanation/SKILL.md", "utf8");
const command = readFileSync("extensions/tars/commands/tars-explain.md", "utf8");
const guide = readFileSync("docs/guidelines/architecture.md", "utf8");

test("the draft example in the skill is a valid draft and passes the checks", () => {
  const json = /```json\n([\s\S]*?)\n```/.exec(skill)?.[1];
  assert.ok(json, "no json block in the skill");
  const value = JSON.parse(json) as DocumentDraft;
  assert.deepEqual(validateDocumentDraft(value), []);
  assert.deepEqual(checkDocument(value.document), []);
});

test("every script the skill runs gets --project, and document gets the draft", () => {
  for (const name of ["config", "document"]) {
    const calls = skill.match(new RegExp(`node \\.\\./\\.\\./scripts/${name}\\.mjs[^\\n\`]*`, "g"));
    assert.ok(calls && calls.length > 0, `${name} is not run`);
    for (const call of calls) assert.ok(call.includes("--project"), call);
  }
  assert.ok(
    skill.includes("scripts/document.mjs --project <project> --draft .tars/drafts/explain.json"),
  );
});

test("the command hands off to the skill and has no placeholder", () => {
  assert.ok(command.includes("`tars-code-explanation` skill"));
  assert.ok(command.includes("allowPromptArgument: true"));
  assert.ok(!command.split("---").slice(2).join("").includes("$"));
});

test("the skill's name is its folder's and under Junie's 64 characters", () => {
  const name = /^name: (.+)$/m.exec(skill)?.[1];
  assert.equal(name, "tars-code-explanation");
  assert.ok((name as string).length <= 64);
});

test("the fixed replies are in the skill as the guideline writes them", () => {
  for (const line of [
    "TARS: name a path or a topic to explain, such as /tars-explain src/cart.",
    'TARS: nothing in this project matches "<subject>".',
    "TARS could not save the explanation:",
    "TARS can't use its config:",
    "The draft is in .tars/drafts/explain.json.",
  ]) {
    assert.ok(skill.includes(line), `skill: ${line}`);
    assert.ok(guide.includes(line), `guideline: ${line}`);
  }
});

test("the skill's limits are the diagram skill's", () => {
  assert.ok(skill.includes("At most 8 participants and 30 steps"));
});
