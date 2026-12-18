import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { entry, finding, review } from "./eval/fixtures.ts";

const script = resolve("src/dev/eval-score.ts");

function run(...args: string[]) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
}

const F = "src/A.java";
const CASE = {
  description: "One.",
  expected: [entry("E1", "blocker", F, 10, 12, { summary: "SQL." })],
};

function setup(runs: Record<string, unknown>, caseJson: unknown = CASE, ticket?: unknown) {
  const root = mkdtempSync(join(tmpdir(), "tars-score-"));
  const cases = join(root, "cases");
  const results = join(root, "results");
  mkdirSync(join(cases, "r", "c"), { recursive: true });
  if (caseJson !== null)
    writeFileSync(join(cases, "r", "c", "case.json"), JSON.stringify(caseJson));
  if (ticket !== undefined)
    writeFileSync(join(cases, "r", "c", "ticket.json"), JSON.stringify(ticket));
  mkdirSync(join(results, "r", "c"), { recursive: true });
  for (const [name, value] of Object.entries(runs)) {
    writeFileSync(
      join(results, "r", "c", name),
      typeof value === "string" ? value : JSON.stringify(value),
    );
  }
  return { cases, results };
}

const hit = (level: "quick" | "standard" = "quick") =>
  review([finding("F1", "blocker", F, 11)], level);

test("prints the text report", () => {
  const { cases, results } = setup({ "a.json": hit(), "b.json": hit() });
  const r = run(results, "--cases", cases);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^eval-score: .* \(1 cases, 2 runs\)\n/);
  assert.match(r.stdout, /stable blockers {15}1\/1 {3}target: all\n/);
  assert.match(r.stdout, /E1 {2}blocker {2}2\/2 {2}A\.java:10-12 {2}SQL\./);
});

test("--json prints levels and cases", () => {
  const { cases, results } = setup({ "a.json": hit() });
  const r = run(results, "--cases", cases, "--json");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.levels[0].recall, { n: 1, d: 1 });
  assert.equal(out.cases[0].name, "c");
});

test("a score below target still exits 0", () => {
  const { cases, results } = setup({ "a.json": review([], "standard") });
  const r = run(results, "--cases", cases);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /BELOW/);
});

function refused(args: string[], message: RegExp) {
  const r = run(...args);
  assert.equal(r.status, 2, r.stdout);
  assert.match(r.stderr, message);
  assert.equal(r.stdout, "");
}

test("a missing results folder", () =>
  refused(["/nonexistent/results"], /^eval-score: .*no such folder/));

test("a folder with no review", () => {
  const { cases, results } = setup({ "notes.txt": "x" });
  refused([results, "--cases", cases], /^eval-score: .*no review found/);
});

test("an invalid review", () => {
  const { cases, results } = setup({ "a.json": { level: "quick" } });
  refused([results, "--cases", cases], /^eval-score: .*a\.json: not a valid review: /);
});

test("a file that is not JSON", () => {
  const { cases, results } = setup({ "a.json": "{nope" });
  refused([results, "--cases", cases], /a\.json: not a valid review: not valid JSON/);
});

test("an unknown case", () => {
  const { cases, results } = setup({ "a.json": hit() }, null);
  refused([results, "--cases", cases], /^eval-score: r\/c: no case\.json in /);
});

test("an invalid case.json", () => {
  const { cases, results } = setup({ "a.json": hit() }, { expected: [] });
  refused([results, "--cases", cases], /^eval-score: r\/c\/case\.json: description/);
});

test("reviews at two levels", () => {
  const { cases, results } = setup({ "a.json": hit("quick"), "b.json": hit("standard") });
  refused(
    [results, "--cases", cases],
    /^eval-score: r\/c: reviews at more than one level \(quick, standard\)/,
  );
});

test("an unknown option, and no folder", () => {
  refused(["x", "--nope"], /^eval-score: /);
  refused([], /^eval-score: usage: /);
});

test("a case with a ticket adds the alignment section and the --json field", () => {
  const ticket = JSON.parse(readFileSync("src/core/tickets/vectors/full.json", "utf8"));
  const caseJson = {
    description: `${ticket.key}: do it.`,
    expected: [],
    alignment: { mismatches: [{ id: "M1", kind: "unmet", file: F, summary: "Missing." }] },
  };
  const checked = {
    ...review([], "standard"),
    ticketAlignment: {
      status: "checked",
      ticket: { key: ticket.key, url: null, summary: "S" },
      compared: ["A criterion"],
      mismatches: [
        {
          id: "M1",
          kind: "unmet",
          title: "T",
          detail: "D",
          criterion: "A criterion",
          location: { file: F },
        },
      ],
    },
  };
  const { cases, results } = setup({ "a.json": checked }, caseJson, ticket);
  const text = run(results, "--cases", cases);
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /ticket alignment \(standard, 1 cases, 1 runs\)/);
  const json = JSON.parse(run(results, "--cases", cases, "--json").stdout);
  assert.deepEqual(json.alignment[0].recall, { n: 1, d: 1 });
  assert.equal(json.cases[0].alignment.checked, 1);
  const plain = setup({ "a.json": hit() });
  assert.equal(
    "alignment" in JSON.parse(run(plain.results, "--cases", plain.cases, "--json").stdout),
    false,
  );
});
