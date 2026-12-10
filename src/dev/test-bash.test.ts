import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";

const runner = resolve(import.meta.dirname, "test-bash.sh");
// /bin/bash is bash 3.2 on macOS; a newer bash first on PATH would hide 3.2 problems.
const bash = existsSync("/bin/bash") ? "/bin/bash" : "bash";
let dir = "";

before(() => {
  dir = mkdtempSync(join(tmpdir(), "tars-test-bash-"));
});
after(() => rmSync(dir, { recursive: true, force: true }));

function run(cwd: string) {
  return spawnSync(bash, [runner], { cwd, encoding: "utf8" });
}

test("no shell tests: exit 0 and say so", () => {
  const empty = mkdtempSync(join(dir, "empty-"));
  const r = run(empty);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^test-bash: bash \d/m);
  if (process.platform === "darwin") assert.match(r.stdout, /^test-bash: bash 3\.2/m);
  assert.match(r.stdout, /^test-bash: no shell tests$/m);
});

test("a passing and a failing test: exit 1 with both reported", () => {
  const mixed = mkdtempSync(join(dir, "mixed-"));
  writeFileSync(join(mixed, "good.test.sh"), "#!/usr/bin/env bash\nexit 0\n");
  writeFileSync(join(mixed, "bad.test.sh"), "#!/usr/bin/env bash\necho boom\nexit 3\n");
  const r = run(mixed);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^ok \.\/good\.test\.sh$/m);
  assert.match(r.stdout, /^FAIL \.\/bad\.test\.sh$/m);
  assert.match(r.stdout, /^ {4}boom$/m);
  assert.match(r.stdout, /^test-bash: 1 passed, 1 failed$/m);
});

test("a test inside node_modules is not run", () => {
  const skipped = mkdtempSync(join(dir, "skipped-"));
  mkdirSync(join(skipped, "node_modules"));
  writeFileSync(join(skipped, "node_modules", "dep.test.sh"), "exit 1\n");
  const r = run(skipped);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /no shell tests/);
});
