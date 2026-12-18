import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const bundle = resolve("extensions/tars/scripts/ticket.mjs");
const CLOUD = "11111111-2222-3333-4444-555555555555";
const TOKEN = "test-token-9f3a";

const temp = (): string => realpathSync(mkdtempSync(join(tmpdir(), "tars-ticket-")));

function project(config?: string): { root: string; xdg: string } {
  const root = temp();
  mkdirSync(join(root, ".git"));
  if (config !== undefined) {
    mkdirSync(join(root, ".tars"));
    writeFileSync(join(root, ".tars/config.yml"), config);
  }
  return { root, xdg: temp() };
}

function run(p: { root: string; xdg: string }, args: string[]) {
  const env: NodeJS.ProcessEnv = { ...process.env, HOME: p.xdg, XDG_CONFIG_HOME: p.xdg };
  return spawnSync(process.execPath, [bundle, "--project", p.root, ...args], {
    encoding: "utf8",
    env,
  });
}

function credentials(p: { xdg: string }, content: string, mode = 0o600): string {
  mkdirSync(join(p.xdg, "tars"), { recursive: true });
  const path = join(p.xdg, "tars/jira-credentials.json");
  writeFileSync(path, content);
  chmodSync(path, mode);
  return path;
}

function line(r: ReturnType<typeof run>): { state: string; message: string; record?: unknown } {
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  assert.match(r.stdout, /^[^\n]*\n$/);
  return JSON.parse(r.stdout);
}

test("no key gives no-key", () => {
  const p = project();
  const out = line(run(p, []));
  assert.deepEqual(out, {
    state: "no-key",
    message: "No ticket key found, so no ticket was read.",
  });
  assert.equal(existsSync(join(p.root, ".tars/tickets")), false);
});

test("a key without a credentials file gives no-credentials", () => {
  const out = line(run(project(), ["--key", "ABC-1"]));
  assert.equal(out.state, "no-credentials");
  assert.equal("file" in out, false);
});

test("a credentials file others can read gives credentials-unsafe with its path", () => {
  const p = project();
  const path = credentials(
    p,
    JSON.stringify({ email: "a@b.invalid", token: TOKEN, cloudId: CLOUD }),
    0o644,
  );
  const r = run(p, ["--key", "ABC-1"]);
  const out = line(r);
  assert.equal(out.state, "credentials-unsafe");
  assert.ok(out.message.endsWith(`Run chmod 600 ${path}.`), out.message);
  assert.ok(!r.stdout.includes(TOKEN));
});

test("a credentials file with no valid cloudId gives credentials-invalid", () => {
  for (const cloudId of [undefined, "abc"]) {
    const p = project();
    credentials(p, JSON.stringify({ email: "a@b.invalid", token: TOKEN, cloudId }));
    const r = run(p, ["--key", "ABC-1"]);
    assert.equal(line(r).state, "credentials-invalid");
    assert.ok(!r.stdout.includes(TOKEN));
  }
});

test("a bad credentials file gives credentials-invalid and never shows its content", () => {
  const p = project();
  credentials(p, JSON.stringify({ email: "a@b.invalid", token: TOKEN, cloudId: CLOUD, extra: 1 }));
  const r = run(p, ["--key", "ABC-1"]);
  assert.equal(line(r).state, "credentials-invalid");
  assert.ok(!r.stdout.includes(TOKEN));
  assert.equal(existsSync(join(p.root, ".tars/tickets")), false);
});

test("a key that does not match the key pattern is a usage error", () => {
  const r = run(project(), ["--key", "not-a-key"]);
  assert.equal(r.status, 2);
  assert.equal(r.stdout, "");
  assert.equal(r.stderr, "ticket: not a ticket key: not-a-key\n");
});

test("a key with more than the pattern is a usage error", () => {
  assert.equal(run(project(), ["--key", "x ABC-1"]).status, 2);
});

test("an invalid config is exit 1 with its problems on stderr", () => {
  const r = run(project("version: 1\ntracker:\n  keyPattern: ''\n"), ["--key", "ABC-1"]);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /tracker\.keyPattern/);
});

test("--project must be a folder", () => {
  const p = project();
  const r = run({ ...p, root: join(p.root, "nope") }, []);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^ticket: --project is not a directory/);
});
