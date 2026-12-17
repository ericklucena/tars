import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateMrDraft } from "../../core/mr/validate.ts";

const skill = readFileSync("extensions/tars/skills/tars-mr-describe/SKILL.md", "utf8");
const guide = readFileSync("docs/guidelines/architecture.md", "utf8");
const flat = (text: string) => text.replace(/\s+/g, " ");

test("the skill runs scope, target and mr, each with --project", () => {
  const calls = skill.match(/node \.\.\/\.\.\/scripts\/[a-z-]+\.mjs[^\n`]*/g) ?? [];
  const scripts = [...new Set(calls.map((c) => /scripts\/([a-z-]+)\.mjs/.exec(c)?.[1]))].sort();
  assert.deepEqual(scripts, ["mr", "scope", "target"]);
  for (const call of calls) assert.match(call, /--project <project>/, call);
});

test("the question, its answers and the reason line are in the skill and the guideline", () => {
  for (const line of [
    "Why was this change needed? The commits, the branch and your note don't say.",
    "`Draft without it`",
    "The summary says what the change does instead.",
    "`Stop`",
    "Nothing is written.",
    "Not drafted.",
    "The reason for this change is not in the commits, the branch or your note. To add it: /tars-mr-describe <the reason>.",
    "`no questions`",
  ]) {
    assert.ok(flat(skill).includes(line), `skill: ${line}`);
    assert.ok(flat(guide).includes(line), `guideline: ${line}`);
  }
});

test("the example is a valid draft with an approach, and names no stack", () => {
  const block = /```json\n([\s\S]*?)\n```/.exec(skill)?.[1];
  assert.ok(block !== undefined);
  const example = JSON.parse(block) as {
    approach?: string;
    reviewerGuide: { start: { file: string }[]; skip?: { file: string }[] };
    testing: { evidence: { file?: string }[] };
  };
  assert.deepEqual(validateMrDraft(example), []);
  assert.ok((example.approach ?? "").length > 0);
  const paths = [
    ...example.reviewerGuide.start.map((s) => s.file),
    ...(example.reviewerGuide.skip ?? []).map((s) => s.file),
    ...example.testing.evidence.flatMap((e) => (e.file === undefined ? [] : [e.file])),
  ];
  assert.ok(paths.length > 0);
  for (const p of paths) {
    // a `.test` suffix marks a test file; any other extension would name a stack
    assert.doesNotMatch(p.replace(/\.test$/, ""), /\.[A-Za-z0-9]+$/, p);
  }
});

test("the skill says when to draw, and names every diagram key", () => {
  for (const key of [
    "`diagrams.approach`",
    "`diagrams.before`",
    "`diagrams.deployment`",
    "only with `deployment` notes",
    "at most 10",
  ]) {
    assert.ok(flat(skill).includes(key), key);
  }
  assert.ok(!flat(skill).includes("**A diagram, rarely.**"));
});

test("the skill leads the diagram rules with their triggers, and lists diagrams as a key (4.9)", () => {
  const text = flat(skill);
  const approach = text.indexOf("- **`approach`:**");
  const diagrams = text.indexOf("- **`diagrams`:**");
  const changes = text.indexOf("- **`changes`:**");
  assert.ok(approach >= 0 && diagrams > approach && changes > diagrams, "bullet order");

  const heading = "**A diagram, when the flow changed.** ";
  const start = text.indexOf(heading);
  assert.ok(start >= 0, heading);
  const paragraph = text.slice(
    start + heading.length,
    text.indexOf("- Show only the parts", start),
  );
  assert.ok(paragraph.startsWith("Add `diagrams.approach` when"), paragraph);
  assert.ok(paragraph.includes("three or more parts"));
  assert.ok(paragraph.includes("restructured"));
});

test("the skill names the keys every draft has, and how to leave the others out (4.8)", () => {
  for (const text of [
    "Every draft has",
    "`focus` and `evidence` are `[]`",
    "never write it as `[]`, `{}` or `null`",
    "one Markdown string, with several steps as a list inside it",
  ]) {
    assert.ok(flat(skill).includes(text), text);
  }
});

test("the skill's name is its folder's", () => {
  assert.equal(/^name: (.+)$/m.exec(skill)?.[1], "tars-mr-describe");
});
