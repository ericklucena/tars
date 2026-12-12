import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { validateDraft } from "../../core/review/validate.ts";

const product = readFileSync("docs/guidelines/product.md", "utf8");
const skill = readFileSync("extensions/tars/skills/tars-code-review/SKILL.md", "utf8");

/** Table rows whose first cell is one of the given words in a code span. */
function rows(text: string, words: string[]): string[] {
  return text
    .split("\n")
    .filter((l) => words.some((w) => l.startsWith(`| \`${w}\` |`)))
    .map((l) => l.trim());
}

test("the review skill has the same severity table as product.md", () => {
  const words = ["blocker", "major", "minor", "nit"];
  assert.equal(rows(product, words).length, 4);
  assert.deepEqual(rows(skill, words), rows(product, words));
});

test("the review skill has the same confidence table as product.md", () => {
  const words = ["high", "medium", "low"];
  assert.equal(rows(product, words).length, 3);
  assert.deepEqual(rows(skill, words), rows(product, words));
});

test("the draft example in the review skill is a valid draft", () => {
  const json = /```json\n([\s\S]*?)\n```/.exec(skill)?.[1];
  assert.ok(json, "no json block in the skill");
  assert.deepEqual(validateDraft(JSON.parse(json)), []);
});

test("every script the review skill runs gets --project, and review gets the draft", () => {
  for (const name of ["scope", "target", "review"]) {
    const calls = skill.match(new RegExp(`node \\.\\./\\.\\./scripts/${name}\\.mjs[^\\n\`]*`, "g"));
    assert.ok(calls && calls.length > 0, `${name} is not run`);
    for (const c of calls) assert.ok(c.includes("--project <project>"), c);
  }
  assert.ok(skill.includes("review.mjs --project <project> --draft .tars/drafts/review.json"));
});

test("product.md says what quick reports", () => {
  assert.ok(product.includes("`quick` reports blockers and majors at `high` or `medium`"));
});

test("the review skill reads the project context file first, before § 1", () => {
  const path = "../tars-project-context/SKILL.md";
  assert.ok(skill.includes(`Read \`${path}\``));
  assert.ok(existsSync(resolve("extensions/tars/skills/tars-code-review", path)));
  const zero = skill.indexOf("## 0. Project context");
  const one = skill.indexOf("## 1. ");
  assert.ok(zero >= 0 && one > zero, "§ 0 must come before § 1");
});
