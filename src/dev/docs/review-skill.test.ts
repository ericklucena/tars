import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { SPECIALIST_AREAS, specialistFile } from "../../core/review/specialists.ts";
import { validateDraft } from "../../core/review/validate.ts";

const productFile = readFileSync("docs/guidelines/product.md", "utf8");
// Only this section: the test-gap risk table also has `high`, `medium` and `low` rows.
const product = productFile.slice(
  productFile.indexOf("### Severities and confidence"),
  productFile.indexOf("### MR description (M)"),
);
const skill = readFileSync("extensions/tars/skills/tars-review/SKILL.md", "utf8");
/** Section 5, whose first JSON block is the example draft. */
const draftSection = skill.slice(skill.indexOf("## 5. Write the draft"));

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
  const json = /```json\n([\s\S]*?)\n```/.exec(draftSection)?.[1];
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

test("the review skill takes its guidelines from the scope, not from the context skill", () => {
  assert.ok(!skill.includes("tars-project-context"));
  assert.ok(!skill.includes("## 0."));
  const voice = "../tars-voice/SKILL.md";
  assert.ok(skill.includes(`\`${voice}\``));
  assert.ok(existsSync(resolve("extensions/tars/skills/tars-review", voice)));
  const two = skill.indexOf("## 2. Scope and guidelines");
  const three = skill.indexOf("## 3. ");
  const read = skill.indexOf("read every file in `guidelines`");
  assert.ok(two >= 0 && read > two && read < three, "the guidelines are read in § 2");
});

test("the precedence and citing rules are the same in the review skill and the context skill", () => {
  const context = readFileSync("extensions/tars/skills/tars-project-context/SKILL.md", "utf8");
  for (const name of ["Precedence", "Citing a rule"]) {
    const bullet = (text: string) =>
      new RegExp(`- \\*\\*${name}\\.\\*\\*[\\s\\S]*?\\n(?=- |\\n)`)
        .exec(text)?.[0]
        .replace(/\s+/g, " ")
        .trim();
    assert.ok(bullet(skill), name);
    assert.equal(bullet(skill), bullet(context), name);
  }
});

test("product.md says what standard reports and what happens to low", () => {
  assert.ok(
    product.includes(
      "`standard` reports every\nseverity; its verification pass confirms each `low` suspicion",
    ),
  );
});

test("the review skill verifies at standard, between the review and the draft", () => {
  const three = skill.indexOf("## 3. ");
  const four = skill.indexOf("## 4. Verify (standard and deep)");
  const five = skill.indexOf("## 5. Write the draft");
  assert.ok(three >= 0 && four > three && five > four, "sections 3, 4, 5 in order");
  const verify = skill.slice(four, five);
  assert.ok(verify.includes("`dropped`"));
  assert.ok(verify.includes("Do not answer from memory"));
});

test("deep is built: the skill names the five specialists and has no placeholder level", () => {
  assert.ok(!skill.includes("not built yet"));
  assert.ok(!skill.includes("Ran standard:"));
  const three = skill.indexOf("## 3a. Deep: the specialists");
  const four = skill.indexOf("## 4. Verify (standard and deep)");
  assert.ok(three >= 0 && four > three, "3a sits before section 4");
  for (const area of SPECIALIST_AREAS) {
    assert.ok(skill.includes(`\`tars-review-${area}\``), area);
  }
  assert.ok(skill.includes("`tars:tars-review-security`"));
  assert.ok(skill.includes("Reviewed in this agent, not by a specialist: <areas>."));
  assert.ok(skill.includes("Delegate to all five specialists before anything else"));
  assert.ok(!skill.includes("Ran <n>"));
});

test("the task text names the same output files as the review script deletes", () => {
  const line = /Output: <project>\/\.tars\/drafts\/(review-<area>\.json)/.exec(skill)?.[1];
  assert.ok(line, "no Output line in section 3a");
  for (const area of SPECIALIST_AREAS) {
    assert.equal(line.replace("<area>", area), specialistFile(area));
  }
});

const draftSchema = JSON.parse(readFileSync("schemas/review-draft.v1.json", "utf8")) as {
  $defs: { mismatch: { properties: { kind: { enum: string[] } } } };
  properties: { ticketAlignment: { properties: { compared: { maxItems: number } } } };
};
const ticketSection = skill.slice(
  skill.indexOf("## 3b. Ticket alignment (standard and deep)"),
  skill.indexOf("## 4. Verify (standard and deep)"),
);

test("the ticket section sits between 3a and 4 and follows the ticket skill", () => {
  const a = skill.indexOf("## 3a. Deep: the specialists");
  const b = skill.indexOf("## 3b. Ticket alignment (standard and deep)");
  const c = skill.indexOf("## 4. Verify (standard and deep)");
  assert.ok(a >= 0 && b > a && c > b, "3a, 3b, 4 in order");
  const ticket = "../tars-ticket/SKILL.md";
  assert.ok(ticketSection.includes(`\`${ticket}\``));
  assert.ok(existsSync(resolve("extensions/tars/skills/tars-review", ticket)));
});

test("the ticket section's example is a valid standard and deep draft entry", () => {
  const json = /```json\n([\s\S]*?)\n```/.exec(ticketSection)?.[1];
  assert.ok(json, "no json block in the ticket section");
  const entry = JSON.parse(json);
  assert.equal(entry.status, "checked");
  for (const level of ["standard", "deep"]) {
    const findings = level === "deep" ? [{ ...exampleFinding(), reviewer: "security" }] : [];
    assert.deepEqual(
      validateDraft({
        level,
        headline: "h",
        findings,
        dropped: 0,
        ticketAlignment: entry,
      }),
      [],
      level,
    );
  }
  assert.deepEqual(
    validateDraft({
      level: "standard",
      headline: "h",
      findings: [],
      dropped: 0,
      ticketAlignment: { status: "skipped", reason: "Tickets are not read: no Jira credentials." },
    }),
    [],
  );
});

function exampleFinding(): Record<string, unknown> {
  const json = /```json\n([\s\S]*?)\n```/.exec(draftSection)?.[1] as string;
  return (JSON.parse(json) as { findings: Record<string, unknown>[] }).findings[0] as Record<
    string,
    unknown
  >;
}

test("the ticket section names the mismatch kinds and the bounds of the draft schema", () => {
  for (const kind of draftSchema.$defs.mismatch.properties.kind.enum) {
    assert.ok(ticketSection.includes(`\`${kind}\``), kind);
  }
  const max = draftSchema.properties.ticketAlignment.properties.compared.maxItems;
  assert.ok(ticketSection.includes(`1 to ${max} one-line statements`));
  assert.ok(ticketSection.includes(`0 to ${max}`));
});

test("the ticket section says when the key is left out and when --ticket is passed", () => {
  assert.ok(
    ticketSection.includes("| `no-key` or `no-credentials`, at `standard` | leave it out |"),
  );
  assert.ok(ticketSection.includes("`skipped`"));
  assert.ok(skill.includes("add\n`--ticket <file>` with the `file` of the ticket script's line"));
  assert.ok(skill.includes("never."));
  assert.ok(skill.includes("At `standard` and `deep`, add `ticketAlignment` as section 3b says."));
});
