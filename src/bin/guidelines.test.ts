import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const bundle = resolve("extensions/tars/scripts/guidelines.mjs");

function temp(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "tars-gdl-")));
}

function run(args: string[], cwd = process.cwd()) {
  const env: NodeJS.ProcessEnv = { ...process.env, HOME: temp() };
  delete env.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

test("the mixed fixture: sources in order, rule paths, stacks, warnings, version", () => {
  const r = run(["--project", "evals/repos/mixed"]);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  assert.equal(out.tarsVersion, pkg.version);
  assert.equal(out.root, resolve("evals/repos/mixed"));
  assert.deepEqual(
    out.layers.map((l: { layer: string }) => l.layer),
    ["project", "stack", "baseline"],
  );
  const project = out.layers[0].sources;
  assert.deepEqual(
    project.map((s: { id: string }) => s.id),
    [
      ".tars/guidelines/review.md",
      "docs/architecture.md",
      "AGENTS.md",
      ".junie/rules/style.md",
      "CLAUDE.md",
      ".claude/rules/api.md",
      "README.md",
    ],
  );
  const api = project.find((s: { id: string }) => s.id === ".claude/rules/api.md");
  assert.deepEqual(api.paths, ["backend/src/api/**/*.java"]);
  assert.equal(api.path, resolve("evals/repos/mixed/.claude/rules/api.md"));
  assert.deepEqual(
    out.stacks.stacks.map((s: { name: string }) => s.name),
    ["java", "java-spring", "react-vite"],
  );
  assert.deepEqual(
    out.layers[1].sources.map((s: { id: string; profile: string }) => [s.id, s.profile]),
    [
      ["java", ["concurrency", "correctness", "performance", "security", "tests"]],
      ["java-spring", ["data", "maintainability", "security", "tests", "web"]],
      ["react-vite", ["components", "hooks", "performance", "security", "tests", "typescript"]],
    ].flatMap(([profile, areas]) =>
      (areas as string[]).map((area) => [`tars:profiles/${profile}/${area}.md`, profile]),
    ),
  );
  assert.deepEqual(
    out.layers[2].sources.map((s: { id: string }) => s.id),
    ["correctness", "general", "maintainability", "performance", "security", "tests"].map(
      (area) => `tars:profiles/baseline/${area}.md`,
    ),
  );
  assert.deepEqual(out.warnings, ["guidelines.extra: not found: docs/missing.md"]);
  assert.ok(!r.stdout.includes("notes.md"));
});

test("a fixture with no guideline files", () => {
  const out = JSON.parse(run(["--project", "evals/repos/unknown"]).stdout);
  assert.deepEqual(out.layers[0].sources, []);
  assert.deepEqual(out.warnings, []);
});

test("invalid config exits 1", () => {
  const dir = temp();
  mkdirSync(join(dir, ".tars"));
  writeFileSync(join(dir, ".tars", "config.yml"), "guidelines:\n  extra: docs\n");
  const r = run([], dir);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /^\.tars\/config\.yml:2: guidelines\.extra: must be a list/);
});

test("bad options exit 2", () => {
  assert.equal(run(["--bogus"]).status, 2);
  const r = run(["--project", "/nonexistent/tars"]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^guidelines: --project is not a directory/);
});
