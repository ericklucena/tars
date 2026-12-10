import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const bundle = resolve("extensions/tars/scripts/config.mjs");

function temp(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "tars-bin-")));
}

function run(args: string[], opts: { home: string; cwd: string; xdg?: string }) {
  const env: NodeJS.ProcessEnv = { ...process.env, HOME: opts.home };
  delete env.XDG_CONFIG_HOME;
  if (opts.xdg) env.XDG_CONFIG_HOME = opts.xdg;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd: opts.cwd, env });
}

function project(): { home: string; cwd: string } {
  const home = temp();
  const cwd = temp();
  mkdirSync(join(cwd, ".tars"));
  return { home, cwd };
}

test("no config files: defaults, files null", () => {
  const p = project();
  const r = run([], p);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.root, p.cwd);
  assert.deepEqual(out.files, { personal: null, project: null });
  assert.equal(out.config.voice.humor, 30);
  assert.equal(out.origin["voice.humor"], "default");
});

test("personal and project files are merged", () => {
  const p = project();
  mkdirSync(join(p.home, ".config", "tars"), { recursive: true });
  writeFileSync(join(p.home, ".config", "tars", "config.yml"), "voice:\n  humor: 10\n");
  writeFileSync(join(p.cwd, ".tars", "config.yml"), "review:\n  defaultLevel: deep\n");
  const out = JSON.parse(run([], p).stdout);
  assert.equal(out.config.voice.humor, 10);
  assert.equal(out.origin["voice.humor"], "personal");
  assert.equal(out.config.review.defaultLevel, "deep");
  assert.equal(out.origin["review.defaultLevel"], "project");
  assert.equal(out.files.project, join(p.cwd, ".tars", "config.yml"));
});

test("XDG_CONFIG_HOME is honoured", () => {
  const p = project();
  const xdg = temp();
  mkdirSync(join(xdg, "tars"));
  writeFileSync(join(xdg, "tars", "config.yml"), "voice:\n  humor: 77\n");
  const out = JSON.parse(run([], { ...p, xdg }).stdout);
  assert.equal(out.config.voice.humor, 77);
  assert.equal(out.files.personal, join(xdg, "tars", "config.yml"));
});

test("an invalid project file exits 1 with problems on stderr", () => {
  const p = project();
  writeFileSync(join(p.cwd, ".tars", "config.yml"), "review:\n  defaultLevel: fast\n  levl: 1\n");
  const r = run([], p);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.equal(
    r.stderr,
    '.tars/config.yml:2: review.defaultLevel: must be one of quick, standard, deep (got "fast")\n' +
      ".tars/config.yml:3: review.levl: unknown key\n" +
      "config: 2 problems\n",
  );
});

test("--project selects the root", () => {
  const p = project();
  const other = temp();
  mkdirSync(join(other, ".tars"));
  writeFileSync(join(other, ".tars", "config.yml"), "voice:\n  humor: 5\n");
  const out = JSON.parse(run(["--project", other], p).stdout);
  assert.equal(out.root, other);
  assert.equal(out.config.voice.humor, 5);
});

test("bad options exit 2", () => {
  const p = project();
  const bogus = run(["--bogus"], p);
  assert.equal(bogus.status, 2);
  assert.match(bogus.stderr, /^config: /);
  const missing = run(["--project", join(p.cwd, "nope")], p);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /^config: --project is not a directory/);
});

test("an unreadable config exits 2", () => {
  const p = project();
  mkdirSync(join(p.cwd, ".tars", "config.yml"));
  const r = run([], p);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^config: cannot read /);
});

test("an unknown stack profile exits 1", () => {
  const p = project();
  writeFileSync(join(p.cwd, ".tars", "config.yml"), "stacks: [nope]\n");
  const r = run([], p);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^\.tars\/config\.yml:1: stacks\[0\]: unknown profile "nope" /);
});
