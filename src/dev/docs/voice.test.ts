import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const product = readFileSync("docs/guidelines/product.md", "utf8");
const skill = readFileSync("extensions/tars/skills/tars-voice/SKILL.md", "utf8");

/** First column of the humor-band table: rows that start with a number or a range. */
function bands(text: string): string[] {
  return [...text.matchAll(/^\| (\d+(?:–\d+)?) \|/gm)].map((m) => m[1] as string);
}

function warningLine(text: string): string | undefined {
  return /`(Humor at <n>%\. Running at 75\.)`/.exec(text)?.[1];
}

test("the voice skill has the same humor bands as product.md", () => {
  assert.deepEqual(bands(product), ["0", "1–40", "41–75", "76–100"]);
  assert.deepEqual(bands(skill), bands(product));
});

test("the voice skill has the same warning line as product.md", () => {
  assert.equal(warningLine(product), "Humor at <n>%. Running at 75.");
  assert.equal(warningLine(skill), warningLine(product));
});
