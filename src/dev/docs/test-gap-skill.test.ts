import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateTestGapsDraft } from "../../core/test-gaps/validate.ts";

const productFile = readFileSync("docs/guidelines/product.md", "utf8");
// Only this section: the review's confidence table also has `high`, `medium` and `low` rows.
const product = productFile.slice(
  productFile.indexOf("### Risk in a test-gap report"),
  productFile.indexOf("## Non-functional requirements"),
);
const skill = readFileSync("extensions/tars/skills/tars-test-gap-report/SKILL.md", "utf8");
const command = readFileSync("extensions/tars/commands/tars-test-gaps.md", "utf8");

function rows(text: string, words: string[]): string[] {
  return text
    .split("\n")
    .filter((l) => words.some((w) => l.startsWith(`| \`${w}\` |`)))
    .map((l) => l.trim());
}

test("the skill has the same risk table as product.md", () => {
  const words = ["high", "medium", "low"];
  assert.equal(rows(product, words).length, 3);
  assert.deepEqual(rows(skill, words), rows(product, words));
});

test("the draft example in the skill is a valid draft", () => {
  const json = /```json\n([\s\S]*?)\n```/.exec(skill)?.[1];
  assert.ok(json, "no json block in the skill");
  assert.deepEqual(validateTestGapsDraft(JSON.parse(json)), []);
});

test("every script the skill runs gets --project, and test-gaps gets the draft", () => {
  for (const name of ["scope", "target", "test-gaps"]) {
    const calls = skill.match(new RegExp(`node \\.\\./\\.\\./scripts/${name}\\.mjs[^\\n\`]*`, "g"));
    assert.ok(calls && calls.length > 0, `${name} is not run`);
    for (const call of calls) assert.ok(call.includes("--project"), call);
  }
  assert.ok(
    skill.includes("scripts/test-gaps.mjs --project <project> --draft .tars/drafts/test-gaps.json"),
  );
});

test("the command hands off to the skill; the skill stops on a merge request", () => {
  assert.ok(command.includes("`tars-test-gap-report` skill"));
  assert.ok(
    skill.includes(
      "TARS: test gaps for a merge request need GitLab, which is not available yet; use the branch instead: /tars-test-gaps branch",
    ),
  );
});

test("the skill's limits match the schema's", () => {
  assert.ok(skill.includes("1 to 3 tests"));
  assert.ok(skill.includes("at most 15 gaps"));
});
