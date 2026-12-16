import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const skill = readFileSync("extensions/tars/skills/tars-fix/SKILL.md", "utf8");
const guide = readFileSync("docs/guidelines/architecture.md", "utf8");
const flat = (text: string) => text.replace(/\s+/g, " ");

test("the skill runs finding with --project and saves nothing through a script", () => {
  const calls = skill.match(/node \.\.\/\.\.\/scripts\/[a-z-]+\.mjs[^\n`]*/g) ?? [];
  assert.deepEqual(calls, ["node ../../scripts/finding.mjs --project <project> --id <id>"]);
  assert.ok(skill.includes("../tars-project-context/SKILL.md"));
  assert.ok(skill.includes("../tars-voice/SKILL.md"));
});

test("no edit comes before a yes, and the question is the last line of the preview", () => {
  assert.ok(flat(skill).includes("edit and create no file in the project"));
  assert.ok(skill.includes("Apply this change?\n````"));
  assert.ok(guide.includes("Apply this change?\n````"));
});

test("the fixed replies are in the skill and the guideline", () => {
  for (const line of [
    "Which finding? /tars-fix <id>",
    "- <severity> <id> <file> <title>",
    "TARS fixes one finding per call: /tars-fix <first id>",
    "TARS: <first line of stderr>",
    "TARS: <id> is not in this code. The review is of <reviewed>; you are on <current>.",
    "Not changed: <one or two lines why>.",
    "`Not changed.`",
  ]) {
    assert.ok(flat(skill).includes(line), `skill: ${line}`);
    assert.ok(flat(guide).includes(line), `guideline: ${line}`);
  }
});

test("the skill's name is its folder's", () => {
  assert.equal(/^name: (.+)$/m.exec(skill)?.[1], "tars-fix");
});
