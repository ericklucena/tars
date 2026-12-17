import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChangedFile } from "../target/resolve.ts";
import { er, sequence } from "./diagram-data.ts";
import type { MrDraft } from "./draft.ts";
import { mrForm, SHORT_MAX_FILES, SHORT_MAX_LINES } from "./form.ts";
import { draft as fullDraft } from "./test-data.ts";

const IGNORE = ["**/dist/**", "**/*.lock"];

const file = (path: string, lines: number, binary = false): ChangedFile => ({
  path,
  status: "modified",
  additions: lines,
  deletions: 0,
  binary,
});

/** A draft with nothing beyond the short form's sections. */
function bare(over: Partial<MrDraft> = {}): MrDraft {
  const { changes: _changes, ...d } = fullDraft();
  return { ...d, reviewerGuide: { start: d.reviewerGuide.start, focus: [] }, ...over };
}

const form = (files: ChangedFile[], d = bare()) => mrForm(d, files, IGNORE);

test("at the limits the change is short; one line or one file more is full", () => {
  const three = [file("a.ts", 50), file("b.ts", 40), file("c.ts", SHORT_MAX_LINES - 90)];
  assert.equal(SHORT_MAX_FILES, 3);
  assert.equal(form(three), "short");
  assert.equal(form([...three.slice(0, 2), file("c.ts", SHORT_MAX_LINES - 89)]), "full");
  assert.equal(form([...three, file("d.ts", 0)]), "full");
});

test("deletions count as changed lines", () => {
  assert.equal(form([{ ...file("a.ts", 60), deletions: 41 }]), "full");
});

test("ignored and binary files are not counted", () => {
  assert.equal(form([file("web/dist/app.js", 500), file("src/a.ts", 10)]), "short");
  assert.equal(form([file("logo.png", 0, true), file("src/a.ts", 10)]), "short");
  assert.equal(
    form([file("x.lock", 900), file("a.ts", 1), file("b.ts", 1), file("c.ts", 1)]),
    "short",
  );
});

test("a file too large to review is counted", () => {
  assert.equal(form([file("src/huge.ts", 2500)]), "full");
});

test("a target whose every file is ignored is short", () => {
  assert.equal(form([file("web/dist/a.js", 300), file("web/dist/b.js", 300)]), "short");
});

test("anything only the full form shows makes it full, whatever the size", () => {
  const small = [file("src/a.ts", 5)];
  const g = bare().reviewerGuide;
  const cases: [string, Partial<MrDraft>][] = [
    ["changes", { changes: [{ area: "A", items: ["x"] }] }],
    ["skip", { reviewerGuide: { ...g, skip: [{ file: "src/a.ts", note: "n" }] } }],
    ["questions", { reviewerGuide: { ...g, questions: ["q?"] } }],
    ["focus", { reviewerGuide: { ...g, focus: ["f"] } }],
    ["knownIssues", { knownIssues: ["k"] }],
    ["deployment", { deployment: "d" }],
    ["screenshots", { screenshots: ["s"] }],
    ["diagrams", { diagrams: { approach: sequence() } }],
    ["deployment diagram", { deployment: "d", diagrams: { deployment: er() } }],
  ];
  assert.equal(form(small), "short");
  for (const [name, over] of cases) assert.equal(form(small, bare(over)), "full", name);
});
