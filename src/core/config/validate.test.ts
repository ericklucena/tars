import assert from "node:assert/strict";
import { test } from "node:test";
import { type Problem, validateConfig } from "./validate.ts";
import { readYaml } from "./yaml.ts";

function run(text: string): Problem[] {
  const r = readYaml(text);
  assert.ok(r.ok);
  return validateConfig(r.value, r.lineOf);
}

function one(text: string): string {
  const ps = run(text);
  assert.equal(ps.length, 1, JSON.stringify(ps));
  const p = ps[0] as Problem;
  return `${p.line}|${p.key}|${p.message}`;
}

test("a valid file has no problems", () => {
  assert.deepEqual(
    run(
      "version: 1\nvoice:\n  humor: 0\nreview:\n  defaultLevel: deep\n  renderers: [html]\nstacks: [java-spring, react-vite]\nvcs:\n  url: https://gitlab.example.internal\ntracker:\n  keyPattern: 'ABC-\\d+'\nmr:\n  titleFormat: '{key}: {summary}'\n",
    ),
    [],
  );
  assert.deepEqual(run(""), []);
  assert.deepEqual(run("stacks: auto\n"), []);
});

test("humor: type and range", () => {
  assert.equal(
    one("voice:\n  humor: 150\n"),
    "2|voice.humor|must be an integer from 0 to 100 (got 150)",
  );
  assert.equal(
    one("voice:\n  humor: -1\n"),
    "2|voice.humor|must be an integer from 0 to 100 (got -1)",
  );
  assert.equal(one("voice:\n  humor: high\n"), "2|voice.humor|must be an integer (got string)");
  assert.equal(one("voice:\n  humor: 1.5\n"), "2|voice.humor|must be an integer (got number)");
});

test("null is a type error, not the default", () => {
  assert.equal(one("voice:\n  humor:\n"), "2|voice.humor|must be an integer (got null)");
});

test("review keys", () => {
  assert.equal(
    one("review:\n  defaultLevel: fast\n"),
    '2|review.defaultLevel|must be one of quick, standard, deep (got "fast")',
  );
  assert.equal(one("review:\n  renderers: []\n"), "2|review.renderers|must not be empty");
  assert.equal(
    one("review:\n  renderers: [md, chat, md]\n"),
    '2|review.renderers|must not repeat "md"',
  );
  assert.equal(
    one("review:\n  renderers: [chat, pdf]\n"),
    '2|review.renderers[1]|must be one of chat, md, html, gitlab (got "pdf")',
  );
  assert.equal(one("review:\n  ignore: nope\n"), "2|review.ignore|must be a list (got string)");
  assert.equal(
    one("review:\n  ignore: [a, 3]\n"),
    "2|review.ignore[1]|must be a string (got integer)",
  );
});

test("stacks", () => {
  assert.equal(
    one("stacks: Auto\n"),
    '1|stacks|must be "auto" or a list of profile names (got "Auto")',
  );
  assert.equal(
    one("stacks: [Java_Spring]\n"),
    '1|stacks[0]|must be lowercase words joined by - (got "Java_Spring")',
  );
  assert.equal(one("stacks: []\n"), "1|stacks|must not be empty");
  assert.equal(one("stacks: [a, a]\n"), '1|stacks|must not repeat "a"');
  assert.equal(one("stacks: 3\n"), '1|stacks|must be "auto" or a list of profile names (got 3)');
});

test("guidelines, vcs, tracker, mr", () => {
  assert.equal(
    one("guidelines:\n  extra: docs\n"),
    "2|guidelines.extra|must be a list (got string)",
  );
  assert.equal(one("vcs:\n  host: github\n"), '2|vcs.host|must be "gitlab" (got "github")');
  assert.equal(
    one("vcs:\n  url: gitlab.example.internal\n"),
    '2|vcs.url|must start with http:// or https:// (got "gitlab.example.internal")',
  );
  assert.equal(
    one("tracker:\n  baseUrl: ftp://x\n"),
    '2|tracker.baseUrl|must start with http:// or https:// (got "ftp://x")',
  );
  assert.match(
    one("tracker:\n  keyPattern: '['\n"),
    /^2\|tracker\.keyPattern\|not a valid regular expression: /,
  );
  assert.equal(one("tracker:\n  keyPattern: ''\n"), "2|tracker.keyPattern|must not be empty");
  assert.equal(
    one("tracker:\n  acceptanceField: Acceptance Criteria\n"),
    '2|tracker.acceptanceField|must be a custom field id such as customfield_10122 (got "Acceptance Criteria")',
  );
  assert.deepEqual(run("tracker:\n  acceptanceField: customfield_10122\n"), []);
  assert.equal(
    one("mr:\n  titleFormat: '{ticket} {type}'\n"),
    "2|mr.titleFormat|unknown placeholder {ticket} (allowed: {key}, {type}, {summary})",
  );
  assert.equal(one("mr:\n  titleFormat: ''\n"), "2|mr.titleFormat|must not be empty");
});

test("version", () => {
  assert.equal(one("version: 2\n"), "1|version|must be 1 (got 2)");
});

test("unknown keys, including secret-shaped ones", () => {
  assert.equal(one("review:\n  levl: x\n"), "2|review.levl|unknown key");
  assert.equal(one("a: 1\n"), "1|a|unknown key");
  assert.equal(one("token: abc\n"), "1|token|unknown key");
  assert.equal(one("vcs:\n  token: abc\n"), "2|vcs.token|unknown key");
});

test("a top-level list or scalar", () => {
  assert.equal(one("- a\n"), "1||must be a mapping of keys, not a list");
  assert.equal(one("hello\n"), "1||must be a mapping of keys, not a string");
});

test("a long offending value is cut short", () => {
  const long = "x".repeat(100);
  const p = run(`review:\n  defaultLevel: ${long}\n`)[0] as Problem;
  assert.ok(p.message.length < 120);
  assert.ok(!p.message.includes(long));
});

test("several problems are all reported, one per key, in line order", () => {
  const ps = run("voice:\n  humor: 500\nreview:\n  defaultLevel: x\n  levl: 1\nversion: 3\n");
  assert.deepEqual(
    ps.map((p) => [p.line, p.key]),
    [
      [2, "voice.humor"],
      [4, "review.defaultLevel"],
      [5, "review.levl"],
      [6, "version"],
    ],
  );
});

test("knownStacks: unknown names are reported with their line and the available list", () => {
  const r = readYaml("voice:\n  humor: 5\nstacks:\n  - a\n  - nope\n");
  assert.ok(r.ok);
  const ps = validateConfig(r.value, r.lineOf, ["a", "b"]);
  assert.deepEqual(ps, [
    { line: 5, key: "stacks[1]", message: 'unknown profile "nope" (available: a, b)' },
  ]);
});

test("knownStacks: known names, auto and no list pass; without knownStacks nothing is checked", () => {
  const known = (text: string, k?: string[]) => {
    const r = readYaml(text);
    assert.ok(r.ok);
    return validateConfig(r.value, r.lineOf, k);
  };
  assert.deepEqual(known("stacks: [a, b]\n", ["a", "b"]), []);
  assert.deepEqual(known("stacks: auto\n", ["a"]), []);
  assert.deepEqual(known("voice:\n  humor: 1\n", ["a"]), []);
  assert.deepEqual(known("stacks: [zzz]\n"), []);
});
