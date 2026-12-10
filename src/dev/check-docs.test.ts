import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("the repository's own docs pass the docs check", () => {
  const r = spawnSync(process.execPath, ["src/dev/check-docs.ts"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^check-docs: \d+ files, no problems$/m);
});
