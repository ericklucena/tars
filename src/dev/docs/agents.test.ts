import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { SPECIALIST_AREAS } from "../../core/review/specialists.ts";

const DIR = "extensions/tars/agents";
const skill = readFileSync("extensions/tars/skills/tars-code-review/SKILL.md", "utf8");
const agent = (area: string) => readFileSync(`${DIR}/tars-review-${area}.md`, "utf8");

/** The body with the area word, where the template puts it, and the "What you look for" line out. */
function shared(area: string): string {
  const a = area;
  return agent(a)
    .replace(/^name: .*$/m, "name: X")
    .replace(/^description: .*$/m, "description: X")
    .replace(/\*\*What you look for\.\*\* .*$/m, "**What you look for.** X")
    .replace(`for **${a}** only`, "for **<area>** only")
    .replace(`Report every ${a} problem`, "Report every <area> problem")
    .replaceAll(`"area": "${a}"`, '"area": "<area>"')
    .replaceAll(`"reviewer": "${a}"`, '"reviewer": "<area>"')
    .replace(`\`area\` (\`${a}\`)`, "`area` (`<area>`)")
    .replace(`${a}: <n> findings`, "<area>: <n> findings");
}

test("exactly the five specialists, named after their file, each with a description", () => {
  assert.deepEqual(
    readdirSync(DIR).sort(),
    SPECIALIST_AREAS.map((a) => `tars-review-${a}.md`).sort(),
  );
  for (const area of SPECIALIST_AREAS) {
    const head = /^---\n([\s\S]*?)\n---\n/.exec(agent(area))?.[1] ?? "";
    assert.ok(head.includes(`name: tars-review-${area}\n`), area);
    assert.ok(/^description: ".+"$/m.test(head), area);
    assert.deepEqual(
      head.split("\n").map((l) => l.split(":")[0]),
      ["name", "description"],
      `${area}: only name and description`,
    );
  }
});

test("the five bodies are the same apart from the area and what it looks for", () => {
  const [first, ...rest] = SPECIALIST_AREAS;
  for (const area of rest) assert.equal(shared(area), shared(first as string), area);
});

test("each body has the skill's severity and confidence tables and its citing rule", () => {
  const rows = (text: string, words: string[]) =>
    text.split("\n").filter((l) => words.some((w) => l.startsWith(`| \`${w}\` |`)));
  const cite = (text: string) =>
    /- \*\*Citing a rule\.\*\*[\s\S]*?\n(?=\n|$)/.exec(text)?.[0].replace(/\s+/g, " ");
  assert.ok(cite(skill));
  for (const area of SPECIALIST_AREAS) {
    const body = agent(area);
    for (const words of [
      ["blocker", "major", "minor", "nit"],
      ["high", "medium", "low"],
    ]) {
      assert.deepEqual(rows(body, words), rows(skill, words), area);
    }
    assert.equal(cite(body), cite(skill), area);
  }
});

test("each specialist writes only its own file and answers in one line", () => {
  for (const area of SPECIALIST_AREAS) {
    const body = agent(area);
    assert.ok(body.includes(`"reviewer": "${area}"`), area);
    assert.ok(body.includes(`${area}: <n> findings written to <output file>.`), area);
    assert.ok(body.includes("Write your output file, and no other"), area);
    assert.ok(body.includes("`target.mjs` is the only script you run"), area);
  }
});
