import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { commitAll, makeRepo, put, sh } from "../core/target/test-repo.ts";

const bundle = resolve("extensions/tars/scripts/status.mjs");

function temp(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "tars-status-")));
}

function run(args: string[], cwd = process.cwd(), home = temp()) {
  const env: NodeJS.ProcessEnv = { ...process.env, HOME: home };
  delete env.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

test("the mixed fixture renders the whole block", () => {
  const root = resolve("evals/repos/mixed");
  const r = run(["--project", "evals/repos/mixed"]);
  assert.equal(r.status, 0, r.stderr);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  // The ticket line reads the git state of the checkout running the test; it has its own tests.
  assert.match(r.stdout, /\n\*\*Ticket:\*\* .*\n\n/);
  assert.equal(
    r.stdout.replace(/\*\*Ticket:\*\* .*\n\n/, ""),
    [
      `**TARS ${pkg.version}** · \`${root}\``,
      "",
      "| Setting | Value | From |",
      "|---|---|---|",
      "| voice.humor | 30 | default |",
      "| review.defaultLevel | standard | default |",
      "| review.renderers | chat, md | default |",
      "| review.open | none | default |",
      "| review.ignore | `**/generated/**`, `**/*.lock`, `**/dist/**` | default |",
      "| stacks | auto | default |",
      "| guidelines.extra | docs/architecture.md, docs/missing.md | project |",
      "| vcs.host | gitlab | default |",
      "| vcs.url | unset | default |",
      "| tracker.type | jira | default |",
      "| tracker.baseUrl | unset | default |",
      "| tracker.keyPattern | `[A-Z][A-Z0-9]+-\\d+` | default |",
      "| mr.titleFormat | `{key} {type}: {summary}` | default |",
      "",
      "Config files: personal `~/.config/tars/config.yml` (none), project `.tars/config.yml`",
      "",
      "**Stacks** (detected): java (`backend/pom.xml`), java-spring (`backend/pom.xml`), react-vite (`apps/web/package.json`)",
      "",
      "**Guidelines**, highest precedence first:",
      "- project (7): `.tars/guidelines/review.md`, `docs/architecture.md`, `AGENTS.md`, `.junie/rules/style.md`, `CLAUDE.md`, `.claude/rules/api.md` (only `backend/src/api/**/*.java`), `README.md`",
      "- stack (16): java (5), java-spring (5), react-vite (6)",
      "- baseline (6)",
      "",
      "Warnings:",
      "guidelines.extra: not found: docs/missing.md",
      "",
    ].join("\n"),
  );
});

test("--project from another working directory, and the cwd root without it", () => {
  const p = temp();
  mkdirSync(join(p, ".tars"));
  writeFileSync(join(p, ".tars", "config.yml"), "voice:\n  humor: 90\n");
  const elsewhere = run(["--project", p], temp());
  assert.equal(elsewhere.status, 0, elsewhere.stderr);
  assert.match(elsewhere.stdout, /\| voice\.humor \| 90 \| project \|/);
  assert.match(elsewhere.stdout, /project `\.tars\/config\.yml`\n/);
  const inside = run([], join(p, ".tars"));
  assert.equal(inside.status, 0, inside.stderr);
  assert.match(inside.stdout, new RegExp(`^\\*\\*TARS .*\\*\\* · \`${p}\``));
});

test("an invalid config is exit 1 with the stderr of the config script", () => {
  const p = temp();
  mkdirSync(join(p, ".tars"));
  writeFileSync(join(p, ".tars", "config.yml"), "voice:\n  humor: 150\n");
  const r = run(["--project", p]);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.equal(
    r.stderr,
    `${join(p, ".tars", "config.yml")}:2: voice.humor: must be an integer from 0 to 100 (got 150)\nconfig: 1 problem\n`,
  );
});

test("exit 2: unknown option, --project not a directory", () => {
  const unknown = run(["--nope"]);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /^status: /);
  const missing = run(["--project", join(temp(), "absent")]);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /^status: --project is not a directory: /);
});

test("the ticket line: a keyed branch, a link from tracker.baseUrl, and no key", () => {
  const dir = makeRepo();
  put(dir, "a.txt", "1\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "-b", "feature/ABC-7-login");
  put(dir, "a.txt", "2\n");
  commitAll(dir, "ABC-8 add login");
  const plain = run(["--project", dir]);
  assert.equal(plain.status, 0, plain.stderr);
  assert.match(plain.stdout, /\n\*\*Ticket:\*\* ABC-7 \(from the branch\); also named: ABC-8\n/);
  mkdirSync(join(dir, ".tars"));
  writeFileSync(join(dir, ".tars", "config.yml"), "tracker:\n  baseUrl: https://t.example.test/\n");
  const linked = run(["--project", dir]);
  assert.match(
    linked.stdout,
    /\n\*\*Ticket:\*\* ABC-7 \(from the branch\) https:\/\/t\.example\.test\/browse\/ABC-7; also named: ABC-8\n/,
  );
  sh(dir, "checkout", "-q", "-b", "feature/plain", "main");
  put(dir, "a.txt", "3\n");
  commitAll(dir, "no key here");
  assert.match(
    run(["--project", dir]).stdout,
    /\n\*\*Ticket:\*\* none found in the branch name or its commits\n/,
  );
});

test("the ticket line: a folder that is not a git repository still exits 0", () => {
  const r = run(["--project", temp()]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\n\*\*Ticket:\*\* no branch to read: `?not a git repository: /);
});

test("the ticket line: a detached HEAD", () => {
  const dir = makeRepo();
  put(dir, "a.txt", "1\n");
  commitAll(dir, "init");
  sh(dir, "checkout", "-q", "--detach");
  assert.match(
    run(["--project", dir]).stdout,
    /\n\*\*Ticket:\*\* no branch to read: HEAD is detached; use --range or --worktree\n/,
  );
});
