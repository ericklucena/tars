import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkDocument } from "../../core/document/check.ts";
import type { DocumentDraft } from "../../core/document/draft.ts";
import { validateDocumentDraft } from "../../core/document/validate.ts";

const skill = readFileSync("extensions/tars/skills/tars-onboarding-guide/SKILL.md", "utf8");
const command = readFileSync("extensions/tars/commands/tars-onboard.md", "utf8");
const guide = readFileSync("docs/guidelines/architecture.md", "utf8");
const diagramSkill = readFileSync("extensions/tars/skills/tars-diagram-builder/SKILL.md", "utf8");

test("the draft example in the skill is a valid draft and passes the checks", () => {
  const json = /```json\n([\s\S]*?)\n```/.exec(skill)?.[1];
  assert.ok(json, "no json block in the skill");
  const value = JSON.parse(json) as DocumentDraft;
  assert.deepEqual(validateDocumentDraft(value), []);
  assert.deepEqual(checkDocument(value.document), []);
  assert.equal(value.document.kind, "onboarding");
});

test("every script the skill runs gets --project, and document gets the draft", () => {
  for (const name of ["config", "guidelines", "document"]) {
    const calls = skill.match(new RegExp(`node \\.\\./\\.\\./scripts/${name}\\.mjs[^\\n\`]*`, "g"));
    assert.ok(calls && calls.length > 0, `${name} is not run`);
    for (const call of calls) assert.ok(call.includes("--project"), call);
  }
  assert.ok(
    skill.includes("scripts/document.mjs --project <project> --draft .tars/drafts/onboarding.json"),
  );
});

test("the command hands off to the skill, runs whatever the text, and has no placeholder", () => {
  assert.ok(command.includes("`tars-onboarding-guide` skill"));
  assert.ok(command.includes("allowPromptArgument: true"));
  assert.ok(command.includes("whatever the user typed"));
  assert.ok(!command.split("---").slice(2).join("").includes("$"));
});

test("the skill's name is its folder's and under Junie's 64 characters", () => {
  const name = /^name: (.+)$/m.exec(skill)?.[1];
  assert.equal(name, "tars-onboarding-guide");
  assert.ok((name as string).length <= 64);
});

test("the fixed replies are in the skill as the guideline writes them", () => {
  for (const line of [
    "TARS: this project has no files to describe.",
    "TARS could not save the guide:",
    "TARS can't use its config:",
    "The draft is in .tars/drafts/onboarding.json.",
  ]) {
    assert.ok(skill.includes(line), `skill: ${line}`);
    assert.ok(guide.includes(line), `guideline: ${line}`);
  }
});

test("the skill's node limit is the diagram skill's, and it names no stack", () => {
  assert.ok(skill.includes("At most\n  15 nodes") || skill.includes("At most 15 nodes"));
  assert.ok(diagramSkill.includes("15 nodes in a component diagram"));
  assert.ok(!/\b(maven|gradle|spring|react|vite|java)\b/i.test(skill));
});

test("the skill reads the project layer only", () => {
  assert.ok(skill.includes("`project` layer only"));
});
