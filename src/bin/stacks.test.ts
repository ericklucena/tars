import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const bundle = resolve("extensions/tars/scripts/stacks.mjs");

function temp(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "tars-stk-")));
}

function run(args: string[], cwd: string) {
  const env: NodeJS.ProcessEnv = { ...process.env, HOME: temp() };
  delete env.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

const names = (stdout: string) => JSON.parse(stdout).stacks.map((s: { name: string }) => s.name);

test("each fixture via --project", () => {
  const expected: Record<string, string[]> = {
    "java-spring": ["java", "java-spring"],
    "java-jersey": ["java", "java-jersey"],
    "react-vite": ["react-vite"],
    mixed: ["java", "java-spring", "react-vite"],
    unknown: [],
  };
  for (const [fixture, stacks] of Object.entries(expected)) {
    const r = run(["--project", `evals/repos/${fixture}`], process.cwd());
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.equal(out.source, "detected");
    assert.equal(out.root, resolve("evals/repos", fixture));
    assert.deepEqual(names(r.stdout), stacks, fixture);
  }
});

test("from a fixture subfolder the root is the fixture", () => {
  const r = run([], resolve("evals/repos/mixed/apps/web"));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).root, resolve("evals/repos/mixed"));
  assert.deepEqual(names(r.stdout), ["java", "java-spring", "react-vite"]);
});

function projectWith(config: string): string {
  const dir = temp();
  mkdirSync(join(dir, ".tars"));
  writeFileSync(join(dir, ".tars", "config.yml"), config);
  return dir;
}

test("stacks in config overrides detection", () => {
  const r = run(["--project", "."], projectWith("stacks: [react-vite]\n"));
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout).stacks, [{ name: "react-vite", markers: [] }]);
  assert.equal(JSON.parse(r.stdout).source, "config");
});

test("an unknown profile in config exits 1", () => {
  const r = run([], projectWith("voice:\n  humor: 5\nstacks: [react-vite, nope]\n"));
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.equal(
    r.stderr,
    '.tars/config.yml:3: stacks[1]: unknown profile "nope" (available: java, java-jersey, java-spring, react-vite)\nconfig: 1 problem\n',
  );
});

test("baseline is not a stack profile", () => {
  const r = run([], projectWith("stacks: [baseline]\n"));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /stacks\[0\]: unknown profile "baseline"/);
});

test("config.mjs reports the same unknown profile", () => {
  const dir = projectWith("stacks: [nope]\n");
  const r = spawnSync(process.execPath, [resolve("extensions/tars/scripts/config.mjs")], {
    encoding: "utf8",
    cwd: dir,
    env: { ...process.env, HOME: temp(), XDG_CONFIG_HOME: "" },
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /stacks\[0\]: unknown profile "nope"/);
});

test("bad options exit 2", () => {
  assert.equal(run(["--bogus"], process.cwd()).status, 2);
  const r = run(["--project", "/nonexistent/tars"], process.cwd());
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^stacks: --project is not a directory/);
});

test("only profiles name a stack: no profile name in src/core or src/bin code", () => {
  // `baseline` is the reserved language-neutral folder, not a stack.
  const profileNames = readdirSync("extensions/tars/profiles").filter((n) => n !== "baseline");
  assert.ok(profileNames.length >= 3);
  const files: string[] = [];
  for (const dir of ["src/core", "src/bin"]) {
    for (const f of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
      if (f.endsWith(".ts") && !f.endsWith(".test.ts")) files.push(join(dir, f));
    }
  }
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    for (const name of profileNames) assert.ok(!text.includes(name), `${f} names ${name}`);
  }
});
