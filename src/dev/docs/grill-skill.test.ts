import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkDocument } from "../../core/document/check.ts";
import type { DocumentDraft } from "../../core/document/draft.ts";
import { validateDocumentDraft } from "../../core/document/validate.ts";

const skill = readFileSync("extensions/tars/skills/tars-brainstorm-interview/SKILL.md", "utf8");
const command = readFileSync("extensions/tars/commands/tars-grill.md", "utf8");
const guide = readFileSync("docs/guidelines/architecture.md", "utf8");

test("the draft example in the skill is a valid draft and passes the checks", () => {
  const json = /```json\n([\s\S]*?)\n```/.exec(skill)?.[1];
  assert.ok(json, "no json block in the skill");
  const value = JSON.parse(json) as DocumentDraft;
  assert.deepEqual(validateDocumentDraft(value), []);
  assert.deepEqual(checkDocument(value.document), []);
  assert.equal(value.document.kind, "brainstorm");
});

test("every script the skill runs gets --project, and document gets the draft; --save is optional", () => {
  for (const name of ["config", "document"]) {
    const calls = skill.match(new RegExp(`node \\.\\./\\.\\./scripts/${name}\\.mjs[^\\n\`]*`, "g"));
    assert.ok(calls && calls.length > 0, `${name} is not run`);
    for (const call of calls) assert.ok(call.includes("--project"), call);
  }
  assert.ok(
    skill.includes("scripts/document.mjs --project <project> --draft .tars/drafts/grill.json"),
  );
  assert.ok(
    skill.includes("Add\n`--save` only when the user asked") ||
      skill.includes("Add `--save` only when the user asked"),
  );
  assert.ok(!skill.includes("guidelines.mjs"));
});

test("the command hands off to the skill, takes free text and has no placeholder", () => {
  assert.ok(command.includes("`tars-brainstorm-interview` skill"));
  assert.ok(command.includes("allowPromptArgument: true"));
  assert.ok(!command.split("---").slice(2).join("").includes("$"));
});

test("the skill's name is its folder's and under Junie's 64 characters", () => {
  const name = /^name: (.+)$/m.exec(skill)?.[1];
  assert.equal(name, "tars-brainstorm-interview");
  assert.ok((name as string).length <= 64);
});

test("the fixed replies are in the skill as the guideline writes them", () => {
  for (const line of [
    "TARS: say what to brainstorm, such as /tars-grill add coupon codes to checkout.",
    "TARS could not save the brainstorm:",
    "TARS can't use its config:",
    "The draft is in .tars/drafts/grill.json.",
    "No answers came back, so the questions are listed as open.",
  ]) {
    assert.ok(skill.includes(line), `skill: ${line}`);
    assert.ok(guide.includes(line), `guideline: ${line}`);
  }
});

test("the question limit is the guideline's, the skill uses the question tool and names no stack", () => {
  assert.ok(skill.includes("At most 12 questions"));
  assert.ok(guide.includes("at most 12 questions"));
  assert.ok(skill.includes("`AskUserQuestion`"));
  assert.ok(!/\b(maven|gradle|spring|react|vite|java)\b/i.test(skill));
});
