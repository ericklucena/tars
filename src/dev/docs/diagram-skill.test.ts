import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { C4_LEVELS, DIAGRAM_KINDS } from "../../core/diagram/types.ts";
import { validateDiagramDraft } from "../../core/diagram/validate.ts";

const skill = readFileSync("extensions/tars/skills/tars-diagram-builder/SKILL.md", "utf8");
const command = readFileSync("extensions/tars/commands/tars-diagram.md", "utf8");

test("the draft example in the skill is a valid draft", () => {
  const json = /```json\n([\s\S]*?)\n```/.exec(skill)?.[1];
  assert.ok(json, "no json block in the skill");
  assert.deepEqual(validateDiagramDraft(JSON.parse(json)), []);
});

test("every script the skill runs gets --project, and diagram gets the draft", () => {
  for (const name of ["config", "diagram"]) {
    const calls = skill.match(new RegExp(`node \\.\\./\\.\\./scripts/${name}\\.mjs[^\\n\`]*`, "g"));
    assert.ok(calls && calls.length > 0, `${name} is not run`);
    for (const call of calls) assert.ok(call.includes("--project"), call);
  }
  assert.ok(
    skill.includes("scripts/diagram.mjs --project <project> --draft .tars/drafts/diagram.json"),
  );
});

test("the command hands off to the skill", () => {
  assert.ok(command.includes("`tars-diagram-builder` skill"));
  for (const kind of DIAGRAM_KINDS) {
    assert.ok(command.includes(kind === "c4" ? "c4 [" : kind), kind);
  }
});

test("the kind and level words are the schema's", () => {
  const row = skill.split("\n").find((l) => l.startsWith("| first word"));
  assert.ok(row);
  const words = [...row.matchAll(/`(\w+)`/g)].map((m) => m[1]);
  assert.deepEqual(words.slice(0, 4), ["sequence", "component", "c4", "er"]);
  assert.deepEqual([...DIAGRAM_KINDS].sort(), ["c4", "component", "er", "sequence"]);
  const level = skill.split("\n").find((l) => l.startsWith("| after `c4`"));
  assert.ok(level);
  for (const l of C4_LEVELS) assert.ok(level.includes(`\`${l}\``), l);
  assert.ok(command.includes("[context|container|component]"));
});

test("the fixed replies are in the skill as the guideline writes them", () => {
  const guide = readFileSync("docs/guidelines/architecture.md", "utf8");
  for (const line of [
    'TARS: nothing in this project matches "<subject>".',
    "TARS could not save the diagram:",
    "TARS can't use its config:",
    "The draft is in .tars/drafts/diagram.json.",
  ]) {
    assert.ok(skill.includes(line), `skill: ${line}`);
    assert.ok(guide.includes(line), `guideline: ${line}`);
  }
});

test("the skill's limits are the ones the guideline gives", () => {
  assert.ok(skill.includes("at most 8 participants and 30 steps"));
  assert.ok(skill.includes("15 nodes"));
  assert.ok(skill.includes("12 elements"));
  assert.ok(skill.includes("10 entities"));
});
