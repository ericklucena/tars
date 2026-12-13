import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const skill = readFileSync("extensions/tars/skills/tars-router/SKILL.md", "utf8");
const command = readFileSync("extensions/tars/commands/tars.md", "utf8");
const guide = readFileSync("docs/guidelines/architecture.md", "utf8");

const ALLOWED_OUTSIDE_TABLE = ["tars-voice", "tars-project-context", "tars-config", "tars-router"];

const rows = [...skill.matchAll(/^\| `(\/tars-[a-z-]+)` \| `(tars-[a-z-]+)` \|/gm)].map((m) => ({
  command: m[1] as string,
  skill: m[2] as string,
}));
const block = /## Options block\n\n```\n([\s\S]*?)\n```/.exec(skill)?.[1] ?? "";

test("every command has a row in the routing table, and every row's skill exists", () => {
  const commands = readdirSync("extensions/tars/commands")
    .map((f) => f.replace(/\.md$/, ""))
    .filter((n) => n !== "tars");
  const skills = readdirSync("extensions/tars/skills");
  assert.deepEqual(rows.map((r) => r.command.slice(1)).sort(), commands.sort());
  for (const r of rows) assert.ok(skills.includes(r.skill), r.skill);
  for (const s of skills) {
    assert.ok(
      ALLOWED_OUTSIDE_TABLE.includes(s) || rows.some((r) => r.skill === s),
      `skill ${s} is unreachable through /tars`,
    );
  }
});

test("the options block lists every command, at most 24 lines, and only the two /tars forms", () => {
  assert.ok(block.length > 0, "no options block");
  assert.ok(block.split("\n").length <= 24);
  for (const r of rows)
    assert.ok(block.includes(`${r.command} `) || block.includes(`${r.command}\n`), r.command);
  const forms = block
    .split("\n")
    .filter((l) => l.startsWith("/tars "))
    .map((l) => l.split(/\s{2,}/)[0]);
  assert.deepEqual(forms, ["/tars status", "/tars humor 60"]);
});

test("the options block is in the guideline character for character", () => {
  assert.ok(guide.includes(block));
  assert.ok(guide.includes("Routing to <command>."));
  assert.ok(guide.includes("Do you want <a> or <b>?"));
  assert.ok(skill.includes("`Routing to <command>.`"));
  assert.ok(skill.includes("Do you want <a> or <b>?"));
});

test("the command hands off to the router, takes free text and has no placeholder", () => {
  assert.ok(command.includes("`tars-router` skill"));
  assert.ok(command.includes("allowPromptArgument: true"));
  assert.ok(!command.split("---").slice(2).join("").includes("$"));
});

test("the skill's name is its folder's, it names voice and config, and it runs no script", () => {
  const name = /^name: (.+)$/m.exec(skill)?.[1];
  assert.equal(name, "tars-router");
  assert.ok(skill.includes("`tars-voice` skill"));
  assert.ok(skill.includes("`tars-config` skill"));
  assert.ok(!skill.includes("node ../../scripts"));
});

test("the routing rules are written: help, config, tie, no fit", () => {
  assert.ok(skill.includes("`help` alone (any case)"));
  assert.ok(skill.includes("is `status`"));
  assert.ok(skill.includes("Never run both."));
  assert.ok(skill.includes("No routing line, nothing\n   saved."));
});

test("no command word is also a setting name", () => {
  const words = ["review", "describe", "mr", "test-gaps", "diagram", "explain", "onboard", "grill"];
  const settings = ["humor", "level", "renderers", "status", "reset", "unset"];
  assert.deepEqual(
    words.filter((w) => settings.includes(w)),
    [],
  );
});
